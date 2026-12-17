<?php

namespace App\Http\Controllers\Dashboard;

use App\Models\CashMovement;
use App\Models\FloorTable;
use App\Models\Order;
use App\Models\PaymentAttempt;
use App\Models\Product;
use App\Models\Refund;
use App\Models\Shift;
use App\Services\CheckoutService;
use App\Services\Gateways\PaystackClient;
use App\Services\Gateways\PaystackException;
use App\Services\OrderReleaseService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use App\Support\Roles;
use Illuminate\Validation\Rule;

class OrderController extends DashboardController
{
    public function index(Request $r): JsonResponse
    {
        $this->allow($r, Roles::ORDER_READERS);
        $q = $this->branchScoped($this->business($r)->orders()->with(['items', 'tickets'])->latest('id'), $r);
        if ($r->filled('status')) $q->whereIn('status', explode(',', $r->query('status')));
        if ($r->boolean('active')) $q->whereNotIn('status', ['picked_up', 'cancelled']);

        return response()->json($q->paginate(min((int) $r->query('per_page', 30), 100)));
    }

    public function show(Request $r, Order $order): JsonResponse
    {
        $this->allow($r, Roles::ORDER_READERS);
        return response()->json(['data' => $this->ownedOrder($r, $order)->load(['items', 'tickets'])]);
    }

    /**
     * Terminal checkout. Cash is confirmed by the cashier and needs an open shift. Mobile money and card return a checkout
     * intent that the customer pays through the gateway; the kitchen only sees the order after verification.
     */
    public function store(Request $r, CheckoutService $checkout, OrderReleaseService $release): JsonResponse
    {
        $this->allow($r, Roles::FLOOR);
        $b = $this->business($r);
        abort_unless($b->acceptsOrders(), 403, 'New orders are paused for this account. Contact support.');
        $d = $r->validate([
            'kind' => 'sometimes|in:dine_in,takeaway,delivery',
            'table_label' => 'nullable|string|max:30',
            'method' => 'required|in:cash,momo,card',
            'tag' => 'nullable|string|max:6',
            'note' => 'nullable|string|max:500',
            'items' => 'required|array|min:1|max:100',
            'items.*.product_id' => 'required|integer',
            'items.*.quantity' => 'required|integer|min:1|max:99',
            'discount.type' => 'required_with:discount|in:percent,amount',
            'discount.value' => 'required_with:discount|numeric|min:0.01',
            'discount.reason' => 'required_with:discount|string|max:200',
        ]);
        $kind = $d['kind'] ?? 'dine_in';

        $staffDiscount = null;
        if (! empty($d['discount'])) {
            $subtotal = (int) Product::where('business_id', $b->id)->whereIn('id', collect($d['items'])->pluck('product_id'))->get()->keyBy('id')
                ->sum(fn ($p) => (int) round(((float) $p->price) * 100) * (collect($d['items'])->firstWhere('product_id', $p->id)['quantity'] ?? 0));
            $pct = $d['discount']['type'] === 'percent' ? (float) $d['discount']['value'] : ($subtotal > 0 ? $d['discount']['value'] * 100 * 100 / $subtotal : 0);
            if ($pct > config('payments.discount_limit_percent')) {
                $this->audit($r, 'discount.denied', null, ['pct' => round($pct)]);
                $this->allow($r, ['owner', 'manager']); // above the limit needs a manager
            }
            $staffDiscount = ['type' => $d['discount']['type'], 'value' => (float) $d['discount']['value']];
            $this->audit($r, 'discount.applied', null, $d['discount']);
        }

        $shift = $this->branchScoped(Shift::where('business_id', $b->id)->whereNull('closed_at'), $r)->latest('id')->first();
        abort_if($d['method'] === 'cash' && ! $shift, 409, 'Open a shift before taking cash.');

        $label = $kind === 'dine_in' ? 'Table '.($d['table_label'] ?? '?') : ($kind === 'takeaway' ? 'Takeaway' : 'Delivery');
        $intent = $checkout->create($b, [
            'customer_name' => $label, 'customer_phone' => null, 'fulfilment' => $kind === 'delivery' ? 'delivery' : 'pickup',
            'note' => $d['note'] ?? null, 'tag' => $d['tag'] ?? null, 'items' => $d['items'], 'table_label' => $kind === 'dine_in' ? ($d['table_label'] ?? null) : null,
            'staff_discount' => $staffDiscount,
        ], null, 'pos');
        $intent->update(['branch_id' => $this->branchOf($r)]);

        if ($d['method'] !== 'cash') {
            return response()->json(['intent' => ['public_id' => $intent->public_id, 'status' => $intent->status, 'total_minor' => (int) $intent->total_minor]], 201);
        }

        $order = DB::transaction(function () use ($intent, $release, $shift, $r) {
            PaymentAttempt::create([
                'checkout_intent_id' => $intent->id, 'method' => 'cash', 'provider' => 'cashier', 'provider_txn_id' => 'CASH-'.strtoupper(Str::random(8)),
                'amount_minor' => $intent->total_minor, 'currency' => 'GHS', 'status' => 'verified', 'verified_at' => now(),
            ]);
            $order = $release->release($intent, 'cash');
            $order->update(['created_by' => $r->user()->id]);
            $intent->update(['status' => 'paid', 'order_id' => $order->id]);
            $shift->increment('cash_sales_minor', $intent->total_minor);
            return $order;
        });
        $this->audit($r, 'cash.received', $order, ['amount_minor' => $order->total_minor, 'shift' => $shift->id]);

        return response()->json(['data' => $order->load(['items', 'tickets'])], 201);
    }

    /** Kitchen: advance to next status, or set one explicitly. */
    public function updateStatus(Request $r, Order $order): JsonResponse
    {
        $this->allow($r, Roles::FLOOR);
        $d = $r->validate(['status' => ['sometimes', Rule::in([...Order::STATUS_FLOW, 'cancelled'])]]);
        $this->ownedOrder($r, $order);

        $new = $d['status'] ?? $order->nextStatus();
        abort_unless($new, 422, 'Order is already complete.');

        $from = $order->status;
        $order->update(['status' => $new]);
        if ($new === 'cancelled') app(\App\Services\InventoryService::class)->cancelled($order, $from !== 'placed' || $order->tickets()->where('status', '!=', 'queued')->exists(), $r->user()->id);
        // A manual override moves the station tickets along with it.
        if ($new === 'preparing') $order->tickets()->where('status', 'queued')->update(['status' => 'preparing', 'started_at' => now()]);
        if (in_array($new, ['ready', 'picked_up'], true)) $order->tickets()->where('status', '!=', 'ready')->update(['status' => 'ready', 'ready_at' => now()]);
        $this->audit($r, 'order.status', $order, ['from' => $from, 'to' => $new]);

        return response()->json(['data' => $order->fresh(['items', 'tickets'])]);
    }

    /** Pickup staff confirm collection with the customer's code. Handing over twice, or before it's ready, is refused. */
    public function handover(Request $r, Order $order): JsonResponse
    {
        $this->allow($r, Roles::HANDOVER);
        $this->ownedOrder($r, $order);
        $d = $r->validate(['code' => 'required|string|max:8']);

        // Failures are returned (not thrown) so the audit row for a bad attempt is committed rather than rolled back.
        $result = DB::transaction(function () use ($r, $order, $d) {
            $order = Order::whereKey($order->id)->lockForUpdate()->first();
            if ($order->status === 'picked_up') return ['error' => [409, 'Already handed over.']];
            if ($order->status !== 'ready') return ['error' => [409, 'This order is not ready yet.']];
            if (! hash_equals((string) $order->collection_code, $d['code'])) {
                $this->audit($r, 'handover.bad_code', $order);
                return ['error' => [403, 'That code does not match.']];
            }

            $order->update(['status' => 'picked_up', 'handed_over_at' => now(), 'handed_over_by' => $r->user()->id]);
            if ($order->table_label) {
                FloorTable::where('business_id', $order->business_id)->where('label', $order->table_label)->where('state', 'occupied')
                    ->update(['state' => 'cleaning', 'version' => DB::raw('version + 1')]);
            }
            $this->audit($r, 'handover', $order);

            return ['order' => $order->fresh(['items', 'tickets'])];
        });

        if (isset($result['error'])) abort($result['error'][0], $result['error'][1]);

        return response()->json(['data' => $result['order']]);
    }

    /** Refunds need an owner or manager and a reason, can never exceed what was paid, and keep the original payment intact. */
    public function refund(Request $r, Order $order, PaystackClient $paystack): JsonResponse
    {
        $this->allow($r, ['owner', 'manager']);
        $this->ownedOrder($r, $order);
        $d = $r->validate(['reason' => 'required|string|max:200', 'amount_minor' => 'sometimes|integer|min:1']);

        return DB::transaction(function () use ($r, $order, $d, $paystack) {
            $order = Order::whereKey($order->id)->lockForUpdate()->first();
            $remaining = $order->total_minor - $order->refunded_minor;
            $amount = $d['amount_minor'] ?? $remaining;
            abort_if($amount > $remaining, 422, sprintf('You can refund at most GH₵%.2f on this order.', $remaining / 100));

            $refund = Refund::create(['order_id' => $order->id, 'user_id' => $r->user()->id, 'credit_note' => 'CN-'.strtoupper(Str::random(8)), 'amount_minor' => $amount, 'reason' => $d['reason']]);

            // Money paid through Paystack is returned through Paystack. If that fails the whole refund (ledger included) is rolled back.
            $paid = PaymentAttempt::whereHas('intent', fn ($q) => $q->where('order_id', $order->id))->where('provider', 'paystack')->whereIn('status', ['verified', 'partially_refunded'])->first();
            if ($paid) {
                try {
                    $res = $paystack->refund($paid->provider_txn_id, $amount, str_replace('-', '_', $refund->credit_note), $d['reason']);
                } catch (PaystackException $e) {
                    abort(502, 'The payment provider could not process this refund. Nothing was changed. Try again.');
                }
                $refund->update(['provider_reference' => str_replace('-', '_', $refund->credit_note), 'provider_status' => $res['status'] ?? 'pending']);
            }
            $order->update(['refunded_minor' => $order->refunded_minor + $amount, 'payment_status' => ($order->refunded_minor + $amount) >= $order->total_minor ? 'refunded' : 'partially_refunded']);
            PaymentAttempt::whereHas('intent', fn ($q) => $q->where('order_id', $order->id))->where('status', 'verified')
                ->update(['status' => $order->payment_status]);

            if ($order->payment_method === 'cash' && ($shift = Shift::where('business_id', $order->business_id)->whereNull('closed_at')->latest('id')->first())) {
                CashMovement::create(['shift_id' => $shift->id, 'type' => 'out', 'amount_minor' => $amount, 'reason' => "Refund {$order->code}"]);
            }
            $this->audit($r, 'refund', $order, ['amount_minor' => $amount, 'reason' => $d['reason'], 'credit_note' => $refund->credit_note]);

            return response()->json(['refund' => $refund, 'order' => $order->fresh()]);
        });
    }
}
