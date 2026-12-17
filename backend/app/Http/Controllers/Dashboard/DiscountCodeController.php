<?php

namespace App\Http\Controllers\Dashboard;

use App\Models\DiscountCode;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class DiscountCodeController extends DashboardController
{
    public function index(Request $r): JsonResponse
    {
        $this->allowWide($r, ['owner', 'manager']);
        return response()->json(['data' => $this->business($r)->discountCodes()->latest('id')->get()]);
    }

    public function store(Request $r): JsonResponse
    {
        $this->allowWide($r, ['owner', 'manager']);
        $b = $this->business($r);
        $d = $r->validate([
            'code' => ['required', 'alpha_dash', 'max:40', Rule::unique('discount_codes')->where('business_id', $b->id)],
            'percent' => 'required_without:amount|nullable|integer|min:1|max:100',
            'amount' => 'required_without:percent|nullable|numeric|min:0.01',
            'max_uses' => 'nullable|integer|min:1',
            'expires_at' => 'nullable|date|after:now',
        ]);
        $d['code'] = strtoupper($d['code']);
        $code = $b->discountCodes()->create($d);
        $this->audit($r, 'discount.created', $code);
        return response()->json(['data' => $code], 201);
    }

    public function update(Request $r, DiscountCode $discountCode): JsonResponse
    {
        $this->allowWide($r, ['owner', 'manager']);
        $d = $r->validate(['active' => 'sometimes|boolean', 'max_uses' => 'nullable|integer|min:1', 'expires_at' => 'nullable|date']);
        $this->owned($r, $discountCode)->update($d);
        return response()->json(['data' => $discountCode->fresh()]);
    }

    public function destroy(Request $r, DiscountCode $discountCode): JsonResponse
    {
        $this->allowWide($r, ['owner', 'manager']);
        $this->owned($r, $discountCode)->delete();
        return response()->json(['ok' => true]);
    }
}
