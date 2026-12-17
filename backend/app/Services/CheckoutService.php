<?php

namespace App\Services;

use App\Models\Business;
use App\Models\CheckoutIntent;
use App\Models\Customer;
use App\Models\DiscountCode;
use App\Models\Product;
use App\Support\TableToken;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class CheckoutService
{
    public const POINT_MINOR = 10; // 1 loyalty point = 10 pesewas

    public function __construct(private SpinService $spins, private InventoryService $inventory, private TaxService $tax) {}

    /**
     * Creates a checkout intent. The browser only says what and how many; every price comes from the database, in integer pesewas.
     *
     * @param array{
     *   customer_name: string, customer_phone?: ?string, fulfilment?: string, note?: ?string, tag?: ?string,
     *   items: array<int, array{product_id:int, quantity:int}>, points_used?: int, discount_code?: ?string, reward_token?: ?string,
     *   table_label?: ?string, table_token?: ?string, staff_discount?: ?array{type:string, value:float}
     * } $d
     */
    public function create(Business $b, array $d, ?string $idemKey = null, string $channel = 'online'): CheckoutIntent
    {
        // Only open checkouts are deduplicated. A finished, expired or held one never traps a retry.
        if ($idemKey) {
            $existing = CheckoutIntent::where('business_id', $b->id)->where('idempotency_key', $idemKey)->first();
            if ($existing && in_array($existing->refreshStatus()->status, ['awaiting_payment', 'pending'], true)) {
                return $existing;
            }
            if ($existing) $existing->update(['idempotency_key' => null]);
        }

        $products = Product::where('business_id', $b->id)->where('is_available', true)
            ->whereIn('id', collect($d['items'])->pluck('product_id'))->get()->keyBy('id');

        $lines = [];
        foreach ($d['items'] as $i => $item) {
            $p = $products->get($item['product_id']);
            if (! $p) throw ValidationException::withMessages(["items.$i.product_id" => 'This item is unavailable.']);
            if ($p->stock !== null && $p->stock < $item['quantity']) {
                throw ValidationException::withMessages(["items.$i.quantity" => "Only {$p->stock} of {$p->name} left."]);
            }
            $lines[] = ['product_id' => $p->id, 'name' => $p->name, 'unit_minor' => (int) round(((float) $p->price) * 100), 'qty' => (int) $item['quantity']];
        }
        $this->inventory->assertAvailable($b, $lines);
        $subtotal = (int) collect($lines)->sum(fn ($l) => $l['unit_minor'] * $l['qty']);

        // Loyalty points
        $points = 0;
        if (! empty($d['customer_phone']) && ($d['points_used'] ?? 0) > 0) {
            $balance = (int) Customer::where('business_id', $b->id)->where('phone', $d['customer_phone'])->value('points');
            $points = min((int) $d['points_used'], $balance, intdiv($subtotal, self::POINT_MINOR));
        }

        // Discount code (counted as used only when payment is verified)
        $discount = 0;
        $codeId = null;
        if (! empty($d['discount_code'])) {
            $code = DiscountCode::where('business_id', $b->id)->where('code', strtoupper($d['discount_code']))->first();
            if (! $code || ! $code->isUsable()) throw ValidationException::withMessages(['discount_code' => 'Invalid or expired code.']);
            $discount += (int) round($code->discountFor($subtotal / 100) * 100);
            $codeId = $code->id;
        }

        // Spin reward (signed, single-use)
        $reward = $this->spins->redeem($b, $d['reward_token'] ?? null);
        if ($reward) {
            $discount += match ($reward['kind']) {
                'percent' => intdiv($subtotal * (int) $reward['value'], 100),
                'amount' => (int) round($reward['value'] * 100),
                'free_item' => (int) collect($lines)->min('unit_minor'),
                default => 0,
            };
        }

        // Staff discount from the terminal (permission is checked by the controller)
        if (! empty($d['staff_discount']) && (float) $d['staff_discount']['value'] > 0) {
            $v = (float) $d['staff_discount']['value'];
            $discount += $d['staff_discount']['type'] === 'percent' ? intdiv($subtotal * (int) min($v, 100), 100) : (int) round($v * 100);
        }

        $room = $subtotal - $points * self::POINT_MINOR;
        $discount = min($discount, $room);
        $total = $room - $discount;
        if ($channel !== 'pos' && $total <= 0) {
            if ($reward) $this->spins->restore($reward['nonce']);
            throw ValidationException::withMessages(['items' => 'Total must be above GH₵0.00 to pay online.']);
        }

        // Tax on what is left after discounts; an added (exclusive) tax raises the amount the customer pays.
        $taxes = $this->tax->compute($b, $total);
        $total += $taxes['added_minor'];

        // A table only counts when its signed token checks out. Staff terminals are trusted.
        $table = null;
        if ($channel === 'pos') {
            $table = $d['table_label'] ?? null;
        } elseif (TableToken::valid($b->slug, $d['table_label'] ?? null, $d['table_token'] ?? null)) {
            $table = $d['table_label'];
            $channel = 'qr';
        }

        $publicId = 'ci_'.Str::lower(Str::random(16));
        return CheckoutIntent::create([
            'business_id' => $b->id, 'public_id' => $publicId, 'reference' => 'PP-'.strtoupper(substr($publicId, 3)),
            'idempotency_key' => $idemKey, 'channel' => $channel, 'table_label' => $table,
            'customer_name' => $d['customer_name'], 'customer_phone' => $d['customer_phone'] ?? null, 'customer_email' => $d['customer_email'] ?? null,
            'fulfilment' => $d['fulfilment'] ?? 'pickup', 'note' => $d['note'] ?? null, 'tag' => $d['tag'] ?? null,
            'lines' => $lines, 'subtotal_minor' => $subtotal, 'points_used' => $points, 'discount_minor' => $discount,
            'total_minor' => $total, 'tax_minor' => $taxes['tax_minor'], 'tax_lines' => $taxes['lines'] ?: null, 'currency' => 'GHS', 'discount_code_id' => $codeId,
            'status' => 'awaiting_payment', 'expires_at' => now()->addMinutes((int) config('payments.intent_ttl_minutes', 15)),
        ]);
    }
}
