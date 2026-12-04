<?php

namespace App\Http\Controllers\Dashboard;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Business;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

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
        abort_unless(in_array($r->user()->role, $roles, true), 403, 'You do not have permission to do that.');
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
