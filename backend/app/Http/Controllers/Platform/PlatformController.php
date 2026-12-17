<?php

namespace App\Http\Controllers\Platform;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\BillingInvoice;
use App\Models\Business;
use App\Models\OutboxEvent;
use App\Models\PaymentException;
use App\Models\Plan;
use App\Models\WebhookEvent;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Geeks Global Solutions' view of the platform: tenants, plans, subscriptions, billing and service health. It shows usage
 * totals only. Customers, orders and menus of a restaurant are never returned here (PRD section 2: no default access to customer data).
 */
class PlatformController extends Controller
{
    public function tenants(Request $r): JsonResponse
    {
        $q = Business::query()->withCount(['users', 'branches']);
        if ($r->filled('status')) $q->where('status', $r->query('status'));
        if ($s = trim((string) $r->query('search', ''))) $q->where(fn ($w) => $w->where('name', 'like', "%$s%")->orWhere('slug', 'like', "%$s%"));
        $since = now()->subDays(30);
        $orders = DB::table('orders')->where('created_at', '>=', $since)->selectRaw('business_id, count(*) as n, coalesce(sum(total_minor),0) as sales')->groupBy('business_id')->get()->keyBy('business_id');

        return response()->json(['data' => $q->orderBy('name')->get()->map(fn (Business $b) => $this->present($b) + [
            'orders_30d' => (int) ($orders[$b->id]->n ?? 0), 'sales_30d_minor' => (int) ($orders[$b->id]->sales ?? 0),
        ])->values()]);
    }

    public function tenant(Business $business): JsonResponse
    {
        $b = $business->loadCount(['users', 'branches']);

        return response()->json([
            'tenant' => $this->present($b) + [
                'owner' => $b->users()->where('role', 'owner')->first(['name', 'email', 'phone']),
                'open_payment_exceptions' => PaymentException::whereHas('intent', fn ($q) => $q->where('business_id', $b->id))->where('resolved', false)->count(),
            ],
            'invoices' => $b->hasMany(BillingInvoice::class)->latest('id')->limit(24)->get(),
        ]);
    }

    /** Plan, status and period. Suspending has its own call because it needs a reason. */
    public function updateSubscription(Request $r, Business $business): JsonResponse
    {
        $d = $r->validate([
            'plan_key' => ['sometimes', Rule::exists('plans', 'key')->where('is_active', true)],
            'status' => ['sometimes', Rule::in(['trial', 'active', 'past_due', 'cancelled'])],
            'plan' => 'sometimes|in:trial,monthly,yearly',
            'trial_ends_at' => 'sometimes|nullable|date',
            'period_ends_at' => 'sometimes|nullable|date',
        ]);
        abort_if($business->status === 'suspended' && isset($d['status']), 422, 'Reactivate the account first.');
        $before = $business->only(array_keys($d));
        $business->update($d);
        $this->audit($business, 'platform.subscription', ['from' => $before, 'to' => $d]);

        return response()->json(['tenant' => $this->present($business->fresh())]);
    }

    public function suspend(Request $r, Business $business): JsonResponse
    {
        $d = $r->validate(['reason' => 'required|string|max:200']);
        abort_if($business->status === 'suspended', 409, 'Already suspended.');
        $business->update(['status' => 'suspended', 'suspended_at' => now(), 'suspended_reason' => $d['reason']]);
        $this->audit($business, 'platform.suspend', $d);

        return response()->json(['tenant' => $this->present($business->fresh())]);
    }

    public function reactivate(Request $r, Business $business): JsonResponse
    {
        abort_unless($business->status === 'suspended', 409, 'This account is not suspended.');
        $business->update(['status' => 'active', 'suspended_at' => null, 'suspended_reason' => null]);
        $this->audit($business, 'platform.reactivate');

        return response()->json(['tenant' => $this->present($business->fresh())]);
    }

    public function plans(): JsonResponse
    {
        return response()->json(['data' => Plan::orderBy('id')->get()]);
    }

    public function updatePlan(Request $r, Plan $plan): JsonResponse
    {
        $d = $r->validate([
            'name' => 'sometimes|string|max:60', 'description' => 'sometimes|nullable|string|max:190',
            'price_monthly_minor' => 'sometimes|nullable|integer|min:0', 'price_yearly_minor' => 'sometimes|nullable|integer|min:0',
            'max_branches' => 'sometimes|nullable|integer|min:1|max:1000', 'is_active' => 'sometimes|boolean',
        ]);
        $plan->update($d);

        return response()->json(['data' => $plan->fresh()]);
    }

    public function createInvoice(Request $r, Business $business): JsonResponse
    {
        $d = $r->validate([
            'plan_key' => ['sometimes', Rule::exists('plans', 'key')], 'amount_minor' => 'required|integer|min:1',
            'period_start' => 'nullable|date', 'period_end' => 'nullable|date|after_or_equal:period_start', 'due_at' => 'nullable|date', 'note' => 'nullable|string|max:190',
        ]);
        $inv = BillingInvoice::create($d + ['business_id' => $business->id, 'plan_key' => $d['plan_key'] ?? $business->plan_key, 'reference' => 'INV-'.now()->format('ym').'-'.strtoupper(Str::random(6))]);
        $this->audit($business, 'platform.invoice', ['reference' => $inv->reference, 'amount_minor' => $inv->amount_minor]);

        return response()->json(['data' => $inv], 201);
    }

    /** Marks an invoice paid (money received outside the app). Paying a past-due account also brings it back to active. */
    public function payInvoice(BillingInvoice $invoice): JsonResponse
    {
        abort_unless($invoice->status === 'open', 409, 'Only an open invoice can be marked paid.');
        $invoice->update(['status' => 'paid', 'paid_at' => now()]);
        $b = $invoice->business;
        if ($b->status === 'past_due') $b->update(['status' => 'active']);
        if ($invoice->period_end && ($b->period_ends_at === null || $b->period_ends_at->lt($invoice->period_end))) $b->update(['period_ends_at' => $invoice->period_end]);
        $this->audit($b, 'platform.invoice_paid', ['reference' => $invoice->reference]);

        return response()->json(['data' => $invoice->fresh()]);
    }

    public function voidInvoice(BillingInvoice $invoice): JsonResponse
    {
        abort_unless($invoice->status === 'open', 409, 'Only an open invoice can be voided.');
        $invoice->update(['status' => 'void']);
        $this->audit($invoice->business, 'platform.invoice_void', ['reference' => $invoice->reference]);

        return response()->json(['data' => $invoice->fresh()]);
    }

    /** Service health: the things that need a person when they go wrong. Counts only. */
    public function health(): JsonResponse
    {
        $db = true;
        try { DB::select('select 1'); } catch (\Throwable) { $db = false; }

        return response()->json([
            'database' => $db, 'time' => now()->toIso8601String(),
            'outbox_backlog' => OutboxEvent::whereNull('published_at')->count(),
            'open_payment_exceptions' => PaymentException::where('resolved', false)->count(),
            'tenants' => Business::selectRaw('status, count(*) as n')->groupBy('status')->pluck('n', 'status'),
            'overdue_invoices' => BillingInvoice::where('status', 'open')->whereNotNull('due_at')->where('due_at', '<', now()->toDateString())->count(),
        ]);
    }

    /** Recent platform actions (suspensions, plan changes, invoices). */
    public function auditLog(): JsonResponse
    {
        return response()->json(['data' => AuditLog::where('action', 'like', 'platform.%')->latest('id')->limit(100)->get(['id', 'business_id', 'user_id', 'action', 'meta', 'created_at'])]);
    }

    private function audit(Business $b, string $action, array $meta = []): void
    {
        AuditLog::create(['business_id' => $b->id, 'user_id' => request()->user()->id, 'action' => $action, 'meta' => $meta ?: null]);
    }

    private function present(Business $b): array
    {
        return [
            'id' => $b->id, 'name' => $b->name, 'slug' => $b->slug, 'type' => $b->type, 'city' => $b->city,
            'plan_key' => $b->plan_key, 'billing_cycle' => $b->plan, 'status' => $b->status, 'accepting_orders' => $b->acceptsOrders(),
            'trial_ends_at' => $b->trial_ends_at, 'period_ends_at' => $b->period_ends_at, 'suspended_at' => $b->suspended_at, 'suspended_reason' => $b->suspended_reason,
            'users' => (int) ($b->users_count ?? 0), 'branches' => (int) ($b->branches_count ?? 0), 'created_at' => $b->created_at,
        ];
    }
}
