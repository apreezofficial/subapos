<?php

namespace App\Http\Controllers\Dashboard;

use App\Models\Order;
use App\Services\OrderService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class OrderController extends DashboardController
{
    public function index(Request $r): JsonResponse
    {
        $q = $this->business($r)->orders()->with('items')->latest('id');
        if ($r->filled('status')) $q->whereIn('status', explode(',', $r->query('status')));
        if ($r->boolean('active')) $q->whereNotIn('status', ['picked_up', 'cancelled']);

        return response()->json($q->paginate(min((int) $r->query('per_page', 30), 100)));
    }

    public function show(Request $r, Order $order): JsonResponse
    {
        return response()->json(['data' => $this->owned($r, $order)->load('items')]);
    }

    /** POS terminal / waiter app: staff create an in-store order. */
    public function store(Request $r, OrderService $orders): JsonResponse
    {
        $d = $r->validate([
            'customer_name' => 'sometimes|string|max:120',
            'customer_phone' => 'nullable|string|max:30',
            'table_label' => 'nullable|string|max:30',
            'fulfilment' => 'sometimes|in:pickup,delivery,dine_in',
            'payment_method' => 'sometimes|in:pay_at_pickup,momo,card,cash',
            'note' => 'nullable|string|max:500',
            'items' => 'required|array|min:1|max:100',
            'items.*.product_id' => 'required|integer',
            'items.*.quantity' => 'required|integer|min:1|max:99',
            'discount_code' => 'nullable|string|max:40',
        ]);
        $d['customer_name'] ??= $d['table_label'] ?? 'Walk-in';
        $d['channel'] = 'in_store';

        $order = $orders->place($this->business($r), $d, $r->user());
        $this->audit($r, 'order.created', $order);
        return response()->json(['data' => $order], 201);
    }

    /** Kitchen: advance to next status, or set one explicitly. */
    public function updateStatus(Request $r, Order $order): JsonResponse
    {
        $d = $r->validate(['status' => ['sometimes', Rule::in([...Order::STATUS_FLOW, 'cancelled'])]]);
        $this->owned($r, $order);

        $new = $d['status'] ?? $order->nextStatus();
        abort_unless($new, 422, 'Order is already complete.');

        $from = $order->status;
        $order->update(['status' => $new]);
        $this->audit($r, 'order.status', $order, ['from' => $from, 'to' => $new]);

        return response()->json(['data' => $order->fresh('items')]);
    }

    public function markPaid(Request $r, Order $order): JsonResponse
    {
        $this->allow($r, ['owner', 'manager', 'waiter']);
        $this->owned($r, $order)->update(['payment_status' => 'paid']);
        $this->audit($r, 'order.paid', $order);
        return response()->json(['data' => $order->fresh()]);
    }
}
