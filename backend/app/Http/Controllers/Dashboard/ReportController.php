<?php

namespace App\Http\Controllers\Dashboard;

use App\Models\Shift;
use App\Support\Roles;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ReportController extends DashboardController
{
    /** X-report: an interim snapshot for the open shift (or today). It never closes or resets the shift. */
    public function x(Request $r): JsonResponse
    {
        $this->allow($r, [...Roles::FINANCE, Roles::CASHIER]);
        $b = $this->business($r);
        $shift = $this->branchScoped(Shift::where('business_id', $b->id)->whereNull('closed_at'), $r)->latest('id')->first();
        $since = $shift?->opened_at ?? now()->startOfDay();
        $orders = $this->branchScoped($b->orders()->where('paid_at', '>=', $since), $r)->get();

        $gross = (int) $orders->sum(fn ($o) => (int) round(((float) $o->subtotal) * 100));
        $discounts = (int) $orders->sum(fn ($o) => (int) round(((float) $o->discount_total) * 100) + $o->points_used * 10);
        $refunds = (int) $orders->sum('refunded_minor');
        $byMethod = ['cash' => 0, 'momo' => 0, 'card' => 0];
        foreach ($orders as $o) $byMethod[$o->payment_method] = ($byMethod[$o->payment_method] ?? 0) + $o->total_minor - $o->refunded_minor;

        $this->audit($r, 'report.x', $shift);

        return response()->json([
            'generated_at' => now()->toIso8601String(), 'since' => $since->toIso8601String(), 'shift_id' => $shift?->id,
            'gross_minor' => $gross, 'discounts_minor' => $discounts, 'refunds_minor' => $refunds,
            'tax_minor' => (int) $orders->sum('tax_minor'), 'tax_note' => \App\Models\TaxRule::where('business_id', $b->id)->inForce()->exists() ? null : 'No tax rule configured yet',
            'net_minor' => $gross - $discounts - $refunds, 'by_method_minor' => $byMethod, 'transactions' => $orders->count(),
            'drawer' => $shift ? [
                'float_minor' => (int) $shift->float_minor, 'cash_sales_minor' => (int) $shift->cash_sales_minor,
                'movements' => $shift->movements()->get(['type', 'amount_minor', 'reason', 'created_at']), 'expected_minor' => $shift->expectedMinor(),
            ] : null,
        ]);
    }
}
