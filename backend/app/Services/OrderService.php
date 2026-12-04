<?php

namespace App\Services;

use App\Models\Business;
use App\Models\Customer;
use App\Models\DiscountCode;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class OrderService
{
    public const POINT_VALUE = 0.10;      // 1 point = GH₵0.10
    public const SPEND_PER_POINT = 10.0;  // earn 1 point per GH₵10 of total

    public function __construct(private SpinService $spins) {}

    /**
     * Prices are always computed from the database, never trusted from the client.
     *
     * @param array{
     *   customer_name: string, customer_phone?: ?string, channel?: string, table_label?: ?string, fulfilment?: string,
     *   payment_method?: string, note?: ?string, items: array<int, array{product_id:int, quantity:int}>,
     *   points_used?: int, discount_code?: ?string, reward_token?: ?string
     * } $data
     */
    public function place(Business $business, array $data, ?User $staff = null): Order
    {
        return DB::transaction(function () use ($business, $data, $staff) {
            $products = Product::where('business_id', $business->id)
                ->where('is_available', true)
                ->whereIn('id', collect($data['items'])->pluck('product_id'))
                ->get()->keyBy('id');

            $lines = [];
            foreach ($data['items'] as $i => $item) {
                $p = $products->get($item['product_id']);
                if (! $p) {
                    throw ValidationException::withMessages(["items.$i.product_id" => 'This item is unavailable.']);
                }
                if ($p->stock !== null && $p->stock < $item['quantity']) {
                    throw ValidationException::withMessages(["items.$i.quantity" => "Only {$p->stock} of {$p->name} left."]);
                }
                $lines[] = [$p, (int) $item['quantity']];
            }

            $subtotal = round(collect($lines)->sum(fn ($l) => $l[0]->price * $l[1]), 2);

            $customer = null;
            if (! empty($data['customer_phone'])) {
                $customer = Customer::firstOrCreate(
                    ['business_id' => $business->id, 'phone' => $data['customer_phone']],
                    ['name' => $data['customer_name']],
                );
            }

            // Points
            $points = 0;
            if ($customer && ($data['points_used'] ?? 0) > 0) {
                $points = min((int) $data['points_used'], $customer->points, (int) floor($subtotal / self::POINT_VALUE));
            }
            $pointsValue = round($points * self::POINT_VALUE, 2);

            // Discount code
            $discount = 0.0;
            if (! empty($data['discount_code'])) {
                $code = DiscountCode::where('business_id', $business->id)
                    ->where('code', strtoupper($data['discount_code']))->lockForUpdate()->first();
                if (! $code || ! $code->isUsable()) {
                    throw ValidationException::withMessages(['discount_code' => 'Invalid or expired code.']);
                }
                $discount += $code->discountFor($subtotal);
                $code->increment('used_count');
            }

            // Spin reward (signed, single-use)
            if ($reward = $this->spins->redeem($business, $data['reward_token'] ?? null)) {
                $discount += match ($reward['kind']) {
                    'percent' => $subtotal * $reward['value'] / 100,
                    'amount' => $reward['value'],
                    'free_item' => (float) collect($lines)->map(fn ($l) => $l[0]->price)->min(),
                    default => 0,
                };
            }

            $discount = round(min($discount, $subtotal - $pointsValue), 2);
            $total = max(0, round($subtotal - $pointsValue - $discount, 2));

            $order = Order::create([
                'business_id' => $business->id,
                'customer_id' => $customer?->id,
                'created_by' => $staff?->id,
                'code' => 'TMP-'.Str::uuid(),
                'channel' => $data['channel'] ?? 'online',
                'table_label' => $data['table_label'] ?? null,
                'customer_name' => $data['customer_name'],
                'customer_phone' => $data['customer_phone'] ?? null,
                'fulfilment' => $data['fulfilment'] ?? 'pickup',
                'payment_method' => $data['payment_method'] ?? 'pay_at_pickup',
                'note' => $data['note'] ?? null,
                'subtotal' => $subtotal,
                'points_used' => $points,
                'discount_total' => $discount,
                'total' => $total,
            ]);
            $order->update(['code' => 'ORD-'.str_pad((string) $order->id, 6, '0', STR_PAD_LEFT)]);

            foreach ($lines as [$p, $qty]) {
                $order->items()->create([
                    'product_id' => $p->id, 'name' => $p->name, 'unit_price' => $p->price,
                    'quantity' => $qty, 'line_total' => round($p->price * $qty, 2),
                ]);
                if ($p->stock !== null) $p->decrement('stock', $qty);
            }

            if ($customer) {
                $customer->decrement('points', $points);
                $customer->increment('points', (int) floor($total / self::SPEND_PER_POINT));
            }

            return $order->fresh('items');
        });
    }
}
