<?php

namespace App\Http\Controllers\Dashboard;

use App\Models\CashMovement;
use App\Models\Shift;
use App\Support\Roles;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ShiftController extends DashboardController
{
    public function show(Request $r): JsonResponse
    {
        $this->allow($r, [...Roles::FLOOR, Roles::ACCOUNTANT]);
        $s = $this->current($r);
        $history = $this->branchScoped(Shift::where('business_id', $this->business($r)->id)->whereNotNull('closed_at'), $r)->latest('id')->limit(5)
            ->get(['id', 'opened_at', 'closed_at', 'float_minor', 'counted_minor', 'variance_minor']);

        return response()->json(['shift' => $s ? $this->present($s) : null, 'history' => $history]);
    }

    public function open(Request $r): JsonResponse
    {
        $this->allow($r, ['owner', 'manager', 'cashier']);
        abort_if($this->current($r), 409, 'A shift is already open.');
        $d = $r->validate(['float_minor' => 'required|integer|min:0']);
        $s = Shift::create(['business_id' => $this->business($r)->id, 'branch_id' => $this->branchOf($r), 'opened_by' => $r->user()->id, 'float_minor' => $d['float_minor'], 'opened_at' => now()]);
        $this->audit($r, 'shift.open', $s, ['float_minor' => $d['float_minor']]);

        return response()->json(['shift' => $this->present($s)], 201);
    }

    public function movement(Request $r): JsonResponse
    {
        $this->allow($r, ['owner', 'manager', 'cashier']);
        $s = $this->current($r);
        abort_unless($s, 409, 'No shift is open.');
        $d = $r->validate(['type' => 'required|in:in,out', 'amount_minor' => 'required|integer|min:1', 'reason' => 'required|string|max:200']);
        CashMovement::create(['shift_id' => $s->id] + $d);
        $this->audit($r, "cash.{$d['type']}", $s, $d);

        return response()->json(['shift' => $this->present($s->fresh())]);
    }

    public function close(Request $r): JsonResponse
    {
        $this->allow($r, ['owner', 'manager']);
        $s = $this->current($r);
        abort_unless($s, 409, 'No shift is open.');
        $d = $r->validate(['counted_minor' => 'required|integer|min:0']);
        $s->update(['closed_at' => now(), 'counted_minor' => $d['counted_minor'], 'variance_minor' => $d['counted_minor'] - $s->expectedMinor()]);
        $this->audit($r, 'shift.close', $s, ['variance_minor' => $s->variance_minor]);

        return response()->json(['shift' => $this->present($s->fresh())]);
    }

    private function current(Request $r): ?Shift
    {
        return $this->branchScoped(Shift::where('business_id', $this->business($r)->id)->whereNull('closed_at'), $r)->latest('id')->first();
    }

    private function present(Shift $s): array
    {
        return $s->toArray() + ['expected_minor' => $s->expectedMinor(), 'movements' => $s->movements()->get()];
    }
}
