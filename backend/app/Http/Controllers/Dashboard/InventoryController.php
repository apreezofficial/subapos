<?php

namespace App\Http\Controllers\Dashboard;

use App\Models\Ingredient;
use App\Models\Product;
use App\Models\RecipeLine;
use App\Models\StockMovement;
use App\Services\InventoryService;
use App\Support\Roles;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/** Ingredients, recipes and the stock ledger (PRD INV-01). Business-wide: stock is not split by branch. */
class InventoryController extends DashboardController
{
    private const WRITERS = [Roles::OWNER, Roles::MANAGER, Roles::STOCK];
    private const READERS = [Roles::OWNER, Roles::MANAGER, Roles::STOCK, Roles::ACCOUNTANT];

    public function __construct(private InventoryService $inventory) {}

    public function index(Request $r): JsonResponse
    {
        $this->allowWide($r, self::READERS);
        $b = $this->business($r);
        $reserved = $this->inventory->reserved($b);
        $rows = $b->hasMany(Ingredient::class)->orderBy('name')->get()->map(fn (Ingredient $i) => $i->toArray() + [
            'low' => $i->isLow(), 'reserved' => round($reserved[$i->id] ?? 0, 3), 'value_minor' => (int) round((float) $i->stock_qty * (int) ($i->cost_minor ?? 0)),
        ]);

        return response()->json(['data' => $rows, 'low_count' => $rows->where('low', true)->count(), 'stock_value_minor' => (int) $rows->sum('value_minor')]);
    }

    public function store(Request $r): JsonResponse
    {
        $this->allowWide($r, self::WRITERS);
        $b = $this->business($r);
        $d = $r->validate([
            'name' => ['required', 'string', 'max:80', Rule::unique('ingredients', 'name')->where('business_id', $b->id)],
            'unit' => 'required|in:g,kg,ml,l,pcs', 'low_at' => 'nullable|numeric|min:0', 'cost_minor' => 'nullable|integer|min:0',
            'opening_qty' => 'nullable|numeric|min:0',
        ]);
        $ing = DB::transaction(function () use ($b, $d, $r) {
            $ing = $b->hasMany(Ingredient::class)->create(collect($d)->only(['name', 'unit', 'low_at', 'cost_minor'])->all());
            if (($d['opening_qty'] ?? 0) > 0) $this->inventory->record($ing, 'opening', (float) $d['opening_qty'], 'Opening stock', $r->user()->id);

            return $ing;
        });
        $this->audit($r, 'ingredient.created', $ing, ['name' => $ing->name]);

        return response()->json(['data' => $ing->fresh()], 201);
    }

    public function update(Request $r, Ingredient $ingredient): JsonResponse
    {
        $this->allowWide($r, self::WRITERS);
        abort_unless($ingredient->business_id === $this->business($r)->id, 404);
        $d = $r->validate([
            'name' => ['sometimes', 'string', 'max:80', Rule::unique('ingredients', 'name')->where('business_id', $ingredient->business_id)->ignore($ingredient->id)],
            'low_at' => 'sometimes|nullable|numeric|min:0', 'cost_minor' => 'sometimes|nullable|integer|min:0', 'is_active' => 'sometimes|boolean',
        ]);
        $ingredient->update($d);
        $this->audit($r, 'ingredient.updated', $ingredient, $d);

        return response()->json(['data' => $ingredient->fresh()]);
    }

    /** Record stock coming in, going out, or being counted. The ledger row is the only way the balance changes. */
    public function move(Request $r, Ingredient $ingredient): JsonResponse
    {
        $this->allowWide($r, self::WRITERS);
        abort_unless($ingredient->business_id === $this->business($r)->id, 404);
        $d = $r->validate([
            'type' => ['required', Rule::in(['receipt', 'waste', 'adjustment', 'count'])],
            'quantity' => 'required|numeric', 'reason' => 'nullable|string|max:190', 'unit_cost_minor' => 'nullable|integer|min:0',
        ]);
        $qty = (float) $d['quantity'];
        if (in_array($d['type'], ['receipt'], true)) abort_if($qty <= 0, 422, 'A receipt must be more than zero.');
        if ($d['type'] === 'waste') { abort_if($qty <= 0, 422, 'Enter the amount wasted.'); $qty = -$qty; }
        if (in_array($d['type'], ['adjustment', 'waste'], true)) abort_if(trim((string) ($d['reason'] ?? '')) === '', 422, 'A reason is required.');
        if ($d['type'] === 'count') {            // the number entered is what was counted on the shelf
            abort_if($qty < 0, 422, 'A count cannot be negative.');
            $qty = $qty - (float) $ingredient->stock_qty;
        }
        $m = $this->inventory->record($ingredient, $d['type'], $qty, $d['reason'] ?? null, $r->user()->id, ['unit_cost_minor' => $d['unit_cost_minor'] ?? null]);
        if ($d['type'] === 'receipt' && isset($d['unit_cost_minor'])) $ingredient->update(['cost_minor' => $d['unit_cost_minor']]);
        $this->audit($r, 'stock.'.$d['type'], $ingredient, ['qty' => $qty, 'reason' => $d['reason'] ?? null]);

        return response()->json(['movement' => $m, 'ingredient' => $ingredient->fresh()], 201);
    }

    public function movements(Request $r, Ingredient $ingredient): JsonResponse
    {
        $this->allowWide($r, self::READERS);
        abort_unless($ingredient->business_id === $this->business($r)->id, 404);

        return response()->json(['data' => StockMovement::where('ingredient_id', $ingredient->id)->latest('id')->limit(100)->get()]);
    }

    public function recipe(Request $r, Product $product): JsonResponse
    {
        $this->allowWide($r, self::READERS);
        abort_unless($product->business_id === $this->business($r)->id, 404);

        return response()->json(['data' => $product->recipe()->with('ingredient:id,name,unit')->get()]);
    }

    /** Replaces the recipe of a product: the ingredients one portion uses. An empty list removes the recipe. */
    public function saveRecipe(Request $r, Product $product): JsonResponse
    {
        $this->allowWide($r, [Roles::OWNER, Roles::MANAGER, Roles::STOCK]);
        $b = $this->business($r);
        abort_unless($product->business_id === $b->id, 404);
        $d = $r->validate([
            'lines' => 'present|array|max:40',
            'lines.*.ingredient_id' => ['required', 'integer', 'distinct', Rule::exists('ingredients', 'id')->where('business_id', $b->id)],
            'lines.*.quantity' => 'required|numeric|gt:0|max:1000000',
        ]);
        DB::transaction(function () use ($product, $d) {
            $product->recipe()->delete();
            foreach ($d['lines'] as $l) RecipeLine::create(['product_id' => $product->id, 'ingredient_id' => $l['ingredient_id'], 'quantity' => $l['quantity']]);
        });
        $this->audit($r, 'recipe.saved', $product, ['lines' => count($d['lines'])]);

        return response()->json(['data' => $product->recipe()->with('ingredient:id,name,unit')->get()]);
    }
}
