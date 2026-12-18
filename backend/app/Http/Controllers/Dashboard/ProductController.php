<?php

namespace App\Http\Controllers\Dashboard;

use App\Models\Product;
use App\Support\Roles;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProductController extends DashboardController
{
    private const MANAGERS = Roles::MANAGERS;

    public function index(Request $r): JsonResponse
    {
        $this->allow($r, Roles::MENU_READERS);
        return response()->json(['data' => $this->business($r)->products()->with('category:id,name')->orderBy('sort_order')->orderBy('id')->get()]);
    }

    /** Fills an empty menu with the starter dishes. Refused when the business already has dishes, so it can never overwrite real ones. */
    public function sample(Request $r): JsonResponse
    {
        $this->allowWide($r, self::MANAGERS);
        $b = $this->business($r);
        abort_if($b->products()->exists(), 409, 'Your menu already has dishes.');
        \App\Support\SampleMenu::install($b);
        $this->audit($r, 'menu.sample_added');

        return response()->json(['ok' => true], 201);
    }

    public function store(Request $r): JsonResponse
    {
        $this->allowWide($r, self::MANAGERS);
        $p = $this->business($r)->products()->create($this->rules($r));
        $this->audit($r, 'product.created', $p);
        return response()->json(['data' => $p->fresh('category:id,name')], 201);
    }

    /** POS barcode scan: a known code returns the item, an unknown one is a 404 and is never silently added. */
    public function byBarcode(Request $r, string $code): JsonResponse
    {
        $this->allow($r, Roles::FLOOR);
        $p = $this->business($r)->products()->where('barcode', $code)->where('is_available', true)->first();
        abort_unless($p, 404, 'No item with that barcode.');
        return response()->json(['data' => $p]);
    }

    public function show(Request $r, Product $product): JsonResponse
    {
        $this->allow($r, Roles::MENU_READERS);
        return response()->json(['data' => $this->owned($r, $product)]);
    }

    public function update(Request $r, Product $product): JsonResponse
    {
        // The stock officer counts and adjusts stock, nothing else: no prices, names, photos or availability.
        if ($r->user()->role === Roles::STOCK) {
            $this->businessWide($r);
            abort_if(array_diff(array_keys($r->all()), ['stock']) !== [], 403, 'Stock officers can only change stock counts.');
            $d = $r->validate(['stock' => 'required|integer|min:0|max:1000000']);
            $before = $product->stock;
            $this->owned($r, $product)->update($d);
            $this->audit($r, 'product.stock', $product, ['from' => $before, 'to' => $d['stock']]);
            return response()->json(['data' => $product->fresh('category:id,name')]);
        }
        $this->allowWide($r, self::MANAGERS);
        $this->owned($r, $product)->update($this->rules($r, true));
        $this->audit($r, 'product.updated', $product);
        return response()->json(['data' => $product->fresh('category:id,name')]);
    }

    public function destroy(Request $r, Product $product): JsonResponse
    {
        $this->allowWide($r, self::MANAGERS);
        $this->owned($r, $product)->delete();
        $this->audit($r, 'product.deleted', null, ['id' => $product->id, 'name' => $product->name]);
        return response()->json(['ok' => true]);
    }

    private function rules(Request $r, bool $partial = false): array
    {
        $req = $partial ? 'sometimes|' : 'required|';
        $businessId = $this->business($r)->id;
        return $r->validate([
            'name' => $req.'string|max:120',
            'price' => $req.'numeric|min:0|max:1000000',
            'description' => 'nullable|string|max:1000',
            'image_url' => ['nullable', 'string', function (string $attr, mixed $v, \Closure $fail) {
                if ($v === null || $v === '') return;
                if (preg_match('#^https?://\S+$#i', $v) && strlen($v) <= 2000) return;
                if (preg_match('#^data:image/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$#', $v) && strlen($v) <= 300000) return;
                $fail('The photo must be an image link or a small uploaded image.');
            }],
            'category_id' => ['nullable', \Illuminate\Validation\Rule::exists('categories', 'id')->where('business_id', $businessId)],
            'is_extra' => 'sometimes|boolean',
            'is_available' => 'sometimes|boolean',
            'stock' => 'nullable|integer|min:0',
            'barcode' => ['nullable', 'string', 'max:60', \Illuminate\Validation\Rule::unique('products', 'barcode')->where('business_id', $businessId)->ignore($r->route('product')?->id)],
            'station' => ['sometimes', \Illuminate\Validation\Rule::in(config('kitchen.stations'))],
            'sort_order' => 'sometimes|integer|min:0',
        ]);
    }
}
