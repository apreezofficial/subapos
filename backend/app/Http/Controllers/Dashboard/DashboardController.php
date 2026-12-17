<?php

namespace App\Http\Controllers\Dashboard;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Business;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;

/** Base for tenant-scoped endpoints: everything is limited to the signed-in user's business. */
abstract class DashboardController extends Controller
{
    protected function business(Request $r): Business
    {
        $business = $r->user()->business;
        abort_unless($business, 403, 'No business attached to this account.');
        return $business;
    }

    /** @param list<string> $roles */
    protected function allow(Request $r, array $roles): void
    {
        abort_unless(in_array($r->user()->role, $roles, true) || $this->approved($r), 403, 'You do not have permission to do that.');
    }

    /** Like allow(), and also refuses staff who work at one branch only: for settings that belong to the whole business. */
    protected function allowWide(Request $r, array $roles): void
    {
        $this->allow($r, $roles);
        $this->businessWide($r);
    }

    protected function businessWide(Request $r): void
    {
        abort_if($r->user()->branch_id !== null, 403, 'This is only available to staff who work across all branches.');
    }

    /** The branch a new sale belongs to: the user's own branch, or the default branch for staff who work across all of them. */
    protected function branchOf(Request $r): int
    {
        return $r->user()->branch_id ?? $this->business($r)->defaultBranch()->id;
    }

    /** Limits a query to the user's branch (staff who work across branches are not limited). */
    protected function branchScoped($query, Request $r, string $column = 'branch_id')
    {
        if ($id = $r->user()->branch_id) $query->where($column, $id);

        return $query;
    }

    /** An order of this business, and of this user's branch when they are limited to one. A foreign order is a 404, as if it did not exist. */
    protected function ownedOrder(Request $r, \App\Models\Order $order): \App\Models\Order
    {
        $this->owned($r, $order);
        abort_if($r->user()->branch_id !== null && $order->branch_id !== $r->user()->branch_id, 404);

        return $order;
    }

    /** True when a manager approved this request with their PIN (single-use token from /dashboard/approvals). */
    private function approved(Request $r): bool
    {
        if ($r->attributes->get('approved')) return true; // already spent earlier in this same request
        $token = $r->header('X-Approval-Token');
        if (! $token) return false;
        try {
            $p = json_decode(Crypt::decryptString($token), true, 512, JSON_THROW_ON_ERROR);
        } catch (\Throwable) {
            return false;
        }
        if (($p['b'] ?? null) !== $this->business($r)->id || ($p['exp'] ?? 0) < now()->timestamp || ! Cache::pull('approval:'.($p['n'] ?? ''))) return false;
        $r->attributes->set('approved', true);

        return true;
    }

    protected function owned(Request $r, Model $model): Model
    {
        abort_unless($model->business_id === $this->business($r)->id, 404);
        return $model;
    }

    protected function audit(Request $r, string $action, ?Model $subject = null, array $meta = []): void
    {
        AuditLog::create([
            'business_id' => $this->business($r)->id, 'user_id' => $r->user()->id, 'action' => $action,
            'subject_type' => $subject ? class_basename($subject) : null, 'subject_id' => $subject?->getKey(), 'meta' => $meta ?: null,
        ]);
    }
}
