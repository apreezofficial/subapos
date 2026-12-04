<?php

namespace App\Http\Controllers\Dashboard;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StorefrontController extends DashboardController
{
    public function show(Request $r): JsonResponse
    {
        $b = $this->business($r);
        return response()->json(['business' => $b->only(['id', 'name', 'slug', 'type', 'phone', 'city']), 'storefront' => $b->storefront]);
    }

    public function update(Request $r): JsonResponse
    {
        $this->allow($r, ['owner', 'manager']);
        $b = $this->business($r);
        $d = $r->validate([
            'name' => 'sometimes|string|max:120',
            'type' => 'sometimes|in:restaurant,cafe,retail',
            'logo_url' => 'nullable|url|max:2000',
            'header_image_url' => 'nullable|url|max:2000',
            'primary_color' => ['sometimes', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'heading_font' => 'sometimes|in:sans,serif,mono',
            'is_published' => 'sometimes|boolean',
        ]);

        $b->update(array_intersect_key($d, array_flip(['name', 'type'])));
        $b->storefront()->updateOrCreate([], array_diff_key($d, array_flip(['name', 'type'])));
        $this->audit($r, 'storefront.updated');

        return response()->json(['business' => $b->fresh()->only(['id', 'name', 'slug', 'type']), 'storefront' => $b->storefront()->first()]);
    }
}
