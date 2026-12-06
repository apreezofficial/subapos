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
