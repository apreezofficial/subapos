<?php

namespace App\Http\Controllers\Dashboard;

use App\Models\Category;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CategoryController extends DashboardController
{
    public function index(Request $r): JsonResponse
    {
        return response()->json(['data' => $this->business($r)->categories()->orderBy('sort_order')->get()]);
    }

    public function store(Request $r): JsonResponse
    {
        $this->allowWide($r, ['owner', 'manager']);
        $b = $this->business($r);
        $d = $r->validate([
            'name' => ['required', 'string', 'max:80', Rule::unique('categories')->where('business_id', $b->id)],
            'sort_order' => 'sometimes|integer|min:0',
        ]);
        return response()->json(['data' => $b->categories()->create($d)], 201);
    }

    public function update(Request $r, Category $category): JsonResponse
    {
        $this->allowWide($r, ['owner', 'manager']);
        $d = $r->validate([
            'name' => ['sometimes', 'string', 'max:80', Rule::unique('categories')->where('business_id', $category->business_id)->ignore($category->id)],
            'sort_order' => 'sometimes|integer|min:0',
        ]);
        $this->owned($r, $category)->update($d);
        return response()->json(['data' => $category->fresh()]);
    }

    public function destroy(Request $r, Category $category): JsonResponse
    {
        $this->allowWide($r, ['owner', 'manager']);
        $this->owned($r, $category)->delete();
        return response()->json(['ok' => true]);
    }
}
