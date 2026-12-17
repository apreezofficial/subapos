<?php

namespace App\Http\Controllers\Public;

use App\Http\Controllers\Controller;
use App\Models\Business;
use App\Models\CheckoutIntent;
use App\Services\CheckoutService;
use App\Services\PaymentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Customers never create orders. They create a checkout intent, pay, and the order is released after server verification. */
class CheckoutController extends Controller
{
    public function store(string $slug, Request $r, CheckoutService $checkout): JsonResponse
    {
        $business = Business::where('slug', $slug)->firstOrFail();
        $state = $business->orderingState();
        abort_unless($state['open'], 403, $state['message']);
        $d = $r->validate([
            'customer_name' => 'required|string|max:120',
            'customer_phone' => 'required|string|max:30',
            'customer_email' => 'nullable|email|max:160',
            'fulfilment' => 'sometimes|in:pickup,delivery',
            'note' => 'nullable|string|max:500',
            'table_label' => 'nullable|string|max:30',
            'table_token' => 'nullable|string|max:64',
            'items' => 'required|array|min:1|max:100',
            'items.*.product_id' => 'required|integer',
            'items.*.quantity' => 'required|integer|min:1|max:99',
            'points_used' => 'sometimes|integer|min:0',
            'discount_code' => 'nullable|string|max:40',
            'reward_token' => 'nullable|string',
        ]);

        $key = $r->header('Idempotency-Key');
        $intent = $checkout->create($business, $d, $key ? substr($key, 0, 100) : null);

        return response()->json(['intent' => $this->summary($intent)], $intent->wasRecentlyCreated ? 201 : 200);
    }

    public function pay(string $publicId, Request $r, PaymentService $payments): JsonResponse
    {
        $intent = CheckoutIntent::where('public_id', $publicId)->firstOrFail();
        $d = $r->validate(['method' => 'required|string']);
        $attempt = $payments->start($intent, $d['method']);

        // checkout_url is the hosted Paystack page to send the customer to. txn_id is only exposed for the mock sandbox.
        return response()->json(['attempt' => [
            'status' => $attempt->status, 'method' => $attempt->method, 'provider' => $attempt->provider, 'checkout_url' => $attempt->checkout_url,
        ] + ($attempt->provider === 'mock' ? ['txn_id' => $attempt->provider_txn_id] : [])], 201);
    }

    /** Return page / poller: verify the open payment with the provider right now. Safe to call repeatedly. */
    public function verify(string $publicId, PaymentService $payments): JsonResponse
    {
        $intent = CheckoutIntent::where('public_id', $publicId)->firstOrFail();
        $result = $payments->verifyOpenAttempt($intent);

        return response()->json(['outcome' => $result['outcome'], 'intent' => $this->summary($intent->fresh()->refreshStatus())]);
    }

    /** Payment status and, once released, the order. The unguessable id is the only way to look an order up. */
    public function show(string $publicId): JsonResponse
    {
        $intent = CheckoutIntent::where('public_id', $publicId)->with('order.items')->firstOrFail()->refreshStatus();
        $attempt = $intent->attempts()->latest('id')->first();
        $order = $intent->order;

        return response()->json([
            'intent' => $this->summary($intent),
            'attempt' => $attempt ? [
                'status' => $attempt->status, 'method' => $attempt->method, 'provider' => $attempt->provider,
                // Only a still-open attempt exposes its hosted link; the sandbox transaction id exists only in mock mode.
                'checkout_url' => $attempt->status === 'pending' ? $attempt->checkout_url : null,
            ] + ($attempt->provider === 'mock' && $attempt->status === 'pending' ? ['txn_id' => $attempt->provider_txn_id] : []) : null,
            'order' => $order ? [
                'code' => $order->code, 'tag' => $order->tag, 'status' => $order->status, 'fulfilment' => $order->fulfilment, 'total_minor' => $order->total_minor,
                'total' => (float) $order->total, 'payment_method' => $order->payment_method, 'table_label' => $order->table_label,
                'payment_status' => $order->payment_status, 'items' => $order->items,
                'collection_code' => in_array($order->status, ['ready', 'picked_up'], true) ? $order->collection_code : null,
            ] : null,
        ]);
    }

    private function summary(CheckoutIntent $i): array
    {
        return ['public_id' => $i->public_id, 'reference' => $i->reference, 'status' => $i->status, 'total_minor' => (int) $i->total_minor, 'currency' => $i->currency, 'expires_at' => $i->expires_at->toIso8601String(), 'table_label' => $i->table_label];
    }
}
