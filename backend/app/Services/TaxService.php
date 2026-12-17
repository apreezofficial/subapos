<?php

namespace App\Services;

use App\Models\Business;
use App\Models\TaxRule;

/**
 * Configurable, effective-dated tax (PRD section 8). Every rule in force today applies to the amount after discounts.
 * An inclusive rule finds the tax already inside the price; an exclusive one is added on top. What was applied is
 * snapshotted on the checkout and the order, so a later rate change never rewrites a past receipt.
 * The rates are the business's accountant's to set: none is built in.
 */
class TaxService
{
    /** @return array{lines: list<array<string,mixed>>, tax_minor: int, added_minor: int} */
    public function compute(Business $b, int $base): array
    {
        $lines = [];
        $tax = 0;
        $added = 0;
        if ($base <= 0) return ['lines' => [], 'tax_minor' => 0, 'added_minor' => 0];
        foreach (TaxRule::where('business_id', $b->id)->inForce()->orderBy('id')->get() as $r) {
            $amount = $r->inclusive ? (int) round($base * $r->rate_bps / (10000 + $r->rate_bps)) : (int) round($base * $r->rate_bps / 10000);
            $lines[] = ['name' => $r->name, 'rate_bps' => (int) $r->rate_bps, 'inclusive' => (bool) $r->inclusive, 'amount_minor' => $amount];
            $tax += $amount;
            if (! $r->inclusive) $added += $amount;
        }

        return ['lines' => $lines, 'tax_minor' => $tax, 'added_minor' => $added];
    }
}
