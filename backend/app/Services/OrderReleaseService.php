<?php

namespace App\Services;

use App\Models\CheckoutIntent;
use App\Models\Customer;
use App\Models\FloorTable;
use App\Models\DiscountCode;
use App\Models\Order;
use App\Models\OrderTicket;
use App\Models\OutboxEvent;
use App\Models\Product;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/** The single place an order is created. Call it only inside the transaction that verified the payment. */
class OrderReleaseService
{
    /** Returns a human reason if the paid items can no longer be fulfilled, otherwise null. Locks the products. */
    public function stockProblem(CheckoutIntent $i): ?string
    {
        $products = Product::whereIn('id', collect($i->lines)->pluck('product_id'))->lockForUpdate()->get()->keyBy('id');
        foreach ($i->lines as $l) {
            $p = $products->get($l['product_id']);
            if (! $p || ! $p->is_available) return "{$l['name']} is no longer available";
            if ((int) round(((float) $p->price) * 100) !== $l['unit_minor']) return "Price of {$l['name']} changed after the checkout was created";
            if ($p->stock !== null && $p->stock < $l['qty']) return "Only {$p->stock} of {$l['name']} left";
        }
        return null;
    }

    public function release(CheckoutIntent $i, string $method): Order
    {
        $customer = null;
        if ($i->customer_phone) {
            $customer = Customer::firstOrCreate(['business_id' => $i->business_id, 'phone' => $i->customer_phone], ['name' => $i->customer_name]);
            // A brand-new row has not loaded its database defaults (points = 0) yet.
            if ($customer->wasRecentlyCreated) $customer->refresh();
        }

        $order = Order::create([
            'business_id' => $i->business_id, 'branch_id' => $i->branch_id ?? \App\Models\Business::find($i->business_id)?->defaultBranch()->id, 'checkout_intent_id' => $i->id, 'customer_id' => $customer?->id,
            'code' => 'TMP-'.Str::uuid(), 'collection_code' => (string) random_int(1000, 9999),
            'channel' => $i->channel === 'pos' ? 'in_store' : $i->channel, 'table_label' => $i->table_label,
            'customer_name' => $i->customer_name, 'customer_phone' => $i->customer_phone,
            'fulfilment' => $i->fulfilment, 'payment_method' => $method, 'payment_status' => 'verified', 'status' => 'placed',
            'note' => $i->note, 'subtotal' => $i->subtotal_minor / 100, 'points_used' => $i->points_used,
            'discount_total' => $i->discount_minor / 100, 'total' => $i->total_minor / 100, 'total_minor' => $i->total_minor, 'tax_minor' => (int) $i->tax_minor, 'tax_lines' => $i->tax_lines, 'paid_at' => now(),
        ]);
        $order->update([
            'code' => 'ORD-'.str_pad((string) $order->id, 6, '0', STR_PAD_LEFT),
            'tag' => $i->tag ?: str_pad((string) ($order->id % 1000), 3, '0', STR_PAD_LEFT), // staff can set a call number, otherwise the last digits
        ]);

        foreach ($i->lines as $l) {
            $order->items()->create([
                'product_id' => $l['product_id'], 'name' => $l['name'], 'unit_price' => $l['unit_minor'] / 100,
                'quantity' => $l['qty'], 'line_total' => ($l['unit_minor'] * $l['qty']) / 100,
            ]);
            Product::where('id', $l['product_id'])->whereNotNull('stock')->decrement('stock', $l['qty']);
        }

        app(InventoryService::class)->consume($order, $i->lines);

        // Split into one ticket per prep station.
        $stations = Product::whereIn('id', collect($i->lines)->pluck('product_id'))->pluck('station', 'id');
        $groups = [];
        foreach ($i->lines as $l) {
            $st = $stations[$l['product_id']] ?? config('kitchen.default_station');
            $groups[$st][] = ['name' => $l['name'], 'qty' => $l['qty']];
        }
        foreach ($groups as $st => $lines) {
            OrderTicket::create(['order_id' => $order->id, 'station' => $st, 'status' => 'queued', 'lines' => $lines]);
        }

        if ($i->table_label) {
            FloorTable::where('business_id', $i->business_id)->where('label', $i->table_label)
                ->update(['state' => 'occupied', 'version' => DB::raw('version + 1')]);
        }

        if ($i->discount_code_id) DiscountCode::where('id', $i->discount_code_id)->increment('used_count');
        if ($customer) {
            $spend = min((int) $i->points_used, (int) $customer->points);
            if ($spend > 0) $customer->decrement('points', $spend);
            $customer->increment('points', intdiv((int) $i->total_minor, 1000)); // 1 point per GH₵10
        }

        OutboxEvent::create(['business_id' => $i->business_id, 'type' => 'order.paid', 'payload' => ['order_id' => $order->id, 'code' => $order->code, 'total_minor' => $i->total_minor]]);

        return $order;
    }
}
