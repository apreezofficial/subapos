<?php

namespace App\Http\Controllers\Dashboard;

use App\Models\TaxRule;
use App\Support\Roles;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Tax rules. Owners and managers set them (their accountant decides the rates); the accountant can read them. Never deleted, only ended. */
class TaxController extends DashboardController
{
    public function index(Request $r): JsonResponse
    {
        $this->allowWide($r, Roles::FINANCE);

        return response()->json(['data' => TaxRule::where('business_id', $this->business($r)->id)->orderByDesc('effective_from')->orderByDesc('id')->get()]);
    }

    public function store(Request $r): JsonResponse
    {
        $this->allowWide($r, Roles::MANAGERS);
        $d = $r->validate([
            'name' => 'required|string|max:60', 'rate_bps' => 'required|integer|min:1|max:5000', 'inclusive' => 'required|boolean',
            'effective_from' => 'required|date', 'effective_to' => 'nullable|date|after_or_equal:effective_from',
        ]);
        $rule = TaxRule::create($d + ['business_id' => $this->business($r)->id]);
        $this->audit($r, 'tax.created', $rule, $d);

        return response()->json(['data' => $rule->fresh()], 201);
    }

    /** Only the end date can change, so history stays honest: to change a rate, end the old rule and add a new one. */
    public function end(Request $r, TaxRule $taxRule): JsonResponse
    {
        $this->allowWide($r, Roles::MANAGERS);
        abort_unless($taxRule->business_id === $this->business($r)->id, 404);
        $d = $r->validate(['effective_to' => 'required|date|after_or_equal:'.$taxRule->effective_from->toDateString()]);
        $taxRule->update($d);
        $this->audit($r, 'tax.ended', $taxRule, $d);

        return response()->json(['data' => $taxRule->fresh()]);
    }
}
