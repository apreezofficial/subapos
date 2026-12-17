<?php

namespace App\Services;

use App\Models\Business;
use App\Models\CheckoutIntent;
use App\Models\Ingredient;
use App\Models\Order;
use App\Models\RecipeLine;
use App\Models\StockMovement;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Ingredient stock. Every change is a row in the append-only ledger and moves the running balance in the same transaction.
 * Sales consume ingredients through recipes; checkout refuses what would go below zero, counting stock already promised to
 * other open checkouts (the reservation), which frees itself when a checkout expires.
 */
class InventoryService
{
    /** Types that add stock, and the types a person may record by hand. */
    public const MANUAL = ['receipt', 'waste', 'adjustment', 'count', 'opening'];

    public function record(Ingredient $ing, string $type, float $qty, ?string $reason = null, ?int $userId = null, array $extra = [], bool $allowNegative = false): StockMovement
    {
        return DB::transaction(function () use ($ing, $type, $qty, $reason, $userId, $extra, $allowNegative) {
            $row = Ingredient::whereKey($ing->id)->lockForUpdate()->firstOrFail();
            $balance = round((float) $row->stock_qty + $qty, 3);
            if ($balance < 0 && ! $allowNegative) {
                throw ValidationException::withMessages(['quantity' => "Not enough {$row->name} in stock: ".rtrim(rtrim((string) $row->stock_qty, '0'), '.')." {$row->unit} left."]);
            }
            $row->update(['stock_qty' => $balance]);

            return StockMovement::create([
                'business_id' => $row->business_id, 'ingredient_id' => $row->id, 'type' => $type, 'quantity' => $qty, 'balance_after' => $balance,
                'reason' => $reason, 'user_id' => $userId,
            ] + $extra);
        });
    }

    /** @param iterable<array{product_id:int, qty:int}> $lines @return array<int,float> ingredient id => amount needed */
    public function requirements(iterable $lines): array
    {
        $lines = collect($lines);
        $need = [];
        if ($lines->isEmpty()) return $need;
        $qty = $lines->groupBy('product_id')->map(fn ($g) => (int) $g->sum('qty'));
        foreach (RecipeLine::whereIn('product_id', $qty->keys())->get() as $r) {
            $need[$r->ingredient_id] = ($need[$r->ingredient_id] ?? 0) + (float) $r->quantity * $qty[$r->product_id];
        }

        return $need;
    }

    /** Ingredient amounts promised to checkouts that are still open (awaiting payment, not expired). */
    public function reserved(Business $b, ?int $exceptIntent = null): array
    {
        $sum = [];
        $open = CheckoutIntent::where('business_id', $b->id)->whereIn('status', ['awaiting_payment', 'pending'])->where('expires_at', '>', now())
            ->when($exceptIntent, fn ($q) => $q->where('id', '!=', $exceptIntent))->get(['lines']);
        foreach ($open as $i) foreach ($this->requirements($i->lines ?? []) as $id => $n) $sum[$id] = ($sum[$id] ?? 0) + $n;

        return $sum;
    }

    /** Throws if the lines need more of any ingredient than is free (in stock and not reserved). Products without a recipe are never blocked. */
    public function assertAvailable(Business $b, array $lines): void
    {
        $need = $this->requirements($lines);
        if (! $need) return;
        $reserved = $this->reserved($b);
        foreach (Ingredient::whereIn('id', array_keys($need))->get() as $ing) {
            $free = (float) $ing->stock_qty - ($reserved[$ing->id] ?? 0);
            if ($need[$ing->id] > $free + 0.0005) {
                throw ValidationException::withMessages(['items' => "We have run out of {$ing->name} for this order. Try something else or fewer."]);
            }
        }
    }

    /** Product ids that cannot be made right now (a recipe ingredient has run out, counting open checkouts). */
    public function soldOutProducts(Business $b): array
    {
        $lines = RecipeLine::whereHas('ingredient', fn ($q) => $q->where('business_id', $b->id))->get();
        if ($lines->isEmpty()) return [];
        $reserved = $this->reserved($b);
        $ings = Ingredient::whereIn('id', $lines->pluck('ingredient_id'))->get()->keyBy('id');

        return $lines->filter(fn ($r) => (float) $ings[$r->ingredient_id]->stock_qty - ($reserved[$r->ingredient_id] ?? 0) < (float) $r->quantity - 0.0005)
            ->pluck('product_id')->unique()->values()->all();
    }

    /** Consumption for a paid order: one ledger row per ingredient. */
    public function consume(Order $order, array $lines): void
    {
        foreach ($this->requirements($lines) as $id => $n) {
            $this->record(Ingredient::findOrFail($id), 'sale', -$n, $order->code, null, ['order_id' => $order->id], true);
        }
    }

    /**
     * A cancelled order. Before preparation started its ingredients go back; once cooking began they were used, so the ledger
     * keeps the consumption and notes the waste instead of restoring them.
     */
    public function cancelled(Order $order, bool $preparationStarted, ?int $userId): void
    {
        $sales = StockMovement::where('order_id', $order->id)->where('type', 'sale')->get();
        foreach ($sales as $s) {
            if (StockMovement::where('order_id', $order->id)->where('ingredient_id', $s->ingredient_id)->whereIn('type', ['cancel_restore', 'waste'])->exists()) continue;
            $ing = Ingredient::find($s->ingredient_id);
            if (! $ing) continue;
            if ($preparationStarted) $this->record($ing, 'waste', 0, 'Order cancelled after preparation began', $userId, ['order_id' => $order->id], true);
            else $this->record($ing, 'cancel_restore', abs((float) $s->quantity), "Order {$order->code} cancelled", $userId, ['order_id' => $order->id], true);
        }
    }
}
