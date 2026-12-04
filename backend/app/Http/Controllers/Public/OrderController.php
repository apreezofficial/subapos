<?php

namespace App\Http\Controllers\Public;

use App\Http\Controllers\Controller;
use App\Models\Business;
use App\Services\OrderService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OrderController extends Controller
{
    public function store(string $slug, Request $r, OrderService $orders): JsonResponse
    {
        $business = Business::where('slug', $slug)->firstOrFail();
        $d = $r->validate([
            'customer_name' => 'required|string|max:120',
            'customer_phone' => 'required|string|max:30',
            'channel' => 'sometimes|in:online,qr',
            'table_label' => 'nullable|string|max:30',
            'fulfilment' => 'sometimes|in:pickup,delivery,dine_in',
            'payment_method' => 'sometimes|in:pay_at_pickup,momo,card',
            'note' => 'nullable|string|max:500',
            'items' => 'required|array|min:1|max:100',
            'items.*.product_id' => 'required|integer',
            'items.*.quantity' => 'required|integer|min:1|max:99',
            'points_used' => 'sometimes|integer|min:0',
            'discount_code' => 'nullable|string|max:40',
            'reward_token' => 'nullable|string',
        ]);

        return response()->json(['order' => $orders->place($business, $d)], 201);
    }

    /** Public tracking page: order code is the lookup key. */
    public function show(string $slug, string $code): JsonResponse
    {
        $order = Business::where('slug', $slug)->firstOrFail()->orders()->where('code', $code)->with('items')->firstOrFail();

        return response()->json(['order' => $order->only(['code', 'status', 'fulfilment', 'payment_method', 'total', 'created_at']) + ['items' => $order->items]]);
    }
}
