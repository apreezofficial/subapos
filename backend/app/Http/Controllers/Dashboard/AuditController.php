<?php

namespace App\Http\Controllers\Dashboard;

use App\Models\AuditLog;
use App\Support\Roles;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AuditController extends DashboardController
{
    /** Newest first. Who did what, for finance and managers. */
    public function index(Request $r): JsonResponse
    {
        $this->allowWide($r, Roles::FINANCE);
        $rows = AuditLog::where('business_id', $this->business($r)->id)->latest('id')->limit(min((int) $r->query('limit', 40), 200))->get();
        $names = \App\Models\User::whereIn('id', $rows->pluck('user_id')->filter())->pluck('name', 'id');

        return response()->json(['data' => $rows->map(fn ($a) => [
            'id' => $a->id, 'at' => $a->created_at->toIso8601String(), 'actor' => $names[$a->user_id] ?? 'system',
            'action' => $a->action, 'subject' => $a->subject_type ? $a->subject_type.' #'.$a->subject_id : null, 'meta' => $a->meta,
        ])]);
    }
}
