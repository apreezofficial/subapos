<?php

namespace App\Http\Controllers\Dashboard;

use App\Models\Expense;
use App\Models\ExpenseCategory;
use App\Support\Roles;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/**
 * Expenses (PRD EXP-01): categories, supplier bills, a link to the receipt, approval, paid or unpaid, and an export for the accountant.
 * Anyone who buys things can record an expense; it waits for approval. Only the owner or a manager approves, and never their own
 * request unless they are the owner.
 */
class ExpenseController extends DashboardController
{
    private const READERS = [Roles::OWNER, Roles::MANAGER, Roles::ACCOUNTANT];
    private const CREATORS = [Roles::OWNER, Roles::MANAGER, Roles::ACCOUNTANT, Roles::STOCK];

    public function categories(Request $r): JsonResponse
    {
        $this->allowWide($r, self::CREATORS);

        return response()->json(['data' => ExpenseCategory::where('business_id', $this->business($r)->id)->orderBy('name')->get()]);
    }

    public function storeCategory(Request $r): JsonResponse
    {
        $this->allowWide($r, self::READERS);
        $b = $this->business($r);
        $d = $r->validate(['name' => ['required', 'string', 'max:60', Rule::unique('expense_categories', 'name')->where('business_id', $b->id)]]);
        $c = ExpenseCategory::create($d + ['business_id' => $b->id]);

        return response()->json(['data' => $c], 201);
    }

    private function filtered(Request $r)
    {
        $q = Expense::where('business_id', $this->business($r)->id)->with(['category:id,name', 'supplier:id,name']);
        if ($r->filled('status')) $q->where('status', $r->query('status'));
        if ($r->filled('paid')) $r->boolean('paid') ? $q->whereNotNull('paid_at') : $q->whereNull('paid_at');
        if ($r->filled('category_id')) $q->where('category_id', (int) $r->query('category_id'));
        if ($r->filled('from')) $q->whereDate('incurred_on', '>=', $r->query('from'));
        if ($r->filled('to')) $q->whereDate('incurred_on', '<=', $r->query('to'));

        return $q;
    }

    public function index(Request $r): JsonResponse
    {
        $this->allowWide($r, self::READERS);
        $rows = $this->filtered($r)->latest('incurred_on')->latest('id')->limit(200)->get();

        return response()->json(['data' => $rows, 'total_minor' => (int) $rows->where('status', '!=', 'rejected')->sum('amount_minor')]);
    }

    public function store(Request $r): JsonResponse
    {
        $this->allowWide($r, self::CREATORS);
        $b = $this->business($r);
        $d = $r->validate([
            'category_id' => ['required', Rule::exists('expense_categories', 'id')->where('business_id', $b->id)],
            'supplier_id' => ['nullable', Rule::exists('suppliers', 'id')->where('business_id', $b->id)],
            'description' => 'required|string|max:190', 'amount_minor' => 'required|integer|min:1|max:100000000000',
            'incurred_on' => 'required|date|before_or_equal:tomorrow', 'attachment_url' => 'nullable|url|max:2000',
        ]);
        $owner = $r->user()->role === Roles::OWNER;
        $e = Expense::create($d + ['business_id' => $b->id, 'created_by' => $r->user()->id, 'status' => $owner ? 'approved' : 'pending'] + ($owner ? ['decided_by' => $r->user()->id, 'decided_at' => now()] : []));
        $this->audit($r, 'expense.created', $e, ['amount_minor' => $e->amount_minor]);

        return response()->json(['data' => $e->fresh(['category:id,name', 'supplier:id,name'])], 201);
    }

    public function decide(Request $r, Expense $expense): JsonResponse
    {
        $this->allowWide($r, Roles::MANAGERS);
        abort_unless($expense->business_id === $this->business($r)->id, 404);
        abort_unless($expense->status === 'pending', 409, 'This expense was already decided.');
        abort_if($expense->created_by === $r->user()->id && $r->user()->role !== Roles::OWNER, 403, 'Someone else must approve your own expense.');
        $d = $r->validate(['decision' => 'required|in:approved,rejected', 'note' => 'nullable|string|max:190']);
        abort_if($d['decision'] === 'rejected' && trim((string) ($d['note'] ?? '')) === '', 422, 'Say why it is rejected.');
        $expense->update(['status' => $d['decision'], 'decided_by' => $r->user()->id, 'decided_at' => now(), 'decision_note' => $d['note'] ?? null]);
        $this->audit($r, 'expense.'.$d['decision'], $expense, ['note' => $d['note'] ?? null]);

        return response()->json(['data' => $expense->fresh(['category:id,name', 'supplier:id,name'])]);
    }

    public function pay(Request $r, Expense $expense): JsonResponse
    {
        $this->allowWide($r, self::READERS);
        abort_unless($expense->business_id === $this->business($r)->id, 404);
        abort_unless($expense->status === 'approved', 409, 'Only an approved expense can be marked paid.');
        abort_if($expense->paid_at, 409, 'Already paid.');
        $d = $r->validate(['method' => 'required|in:cash,momo,bank,card']);
        $expense->update(['paid_at' => now(), 'paid_method' => $d['method']]);
        $this->audit($r, 'expense.paid', $expense, $d);

        return response()->json(['data' => $expense->fresh(['category:id,name', 'supplier:id,name'])]);
    }

    /** Totals by category, paid and unpaid, and a simple cash flow: paid sales less paid expenses, for a date range (default: this month). */
    public function summary(Request $r): JsonResponse
    {
        $this->allowWide($r, self::READERS);
        $b = $this->business($r);
        $from = $r->filled('from') ? $r->date('from')->startOfDay() : now()->startOfMonth();
        $to = $r->filled('to') ? $r->date('to')->endOfDay() : now()->endOfDay();

        $rows = Expense::where('business_id', $b->id)->where('status', 'approved')->whereDate('incurred_on', '>=', $from->toDateString())->whereDate('incurred_on', '<=', $to->toDateString())->get();
        $byCat = $rows->groupBy('category_id')->map(fn ($g) => ['category_id' => $g->first()->category_id, 'total_minor' => (int) $g->sum('amount_minor'), 'unpaid_minor' => (int) $g->whereNull('paid_at')->sum('amount_minor')])->values();
        $sales = (int) DB::table('orders')->where('business_id', $b->id)->whereBetween('paid_at', [$from, $to])->selectRaw('coalesce(sum(total_minor - refunded_minor), 0) as s')->value('s');
        $paid = (int) $rows->whereNotNull('paid_at')->sum('amount_minor');

        return response()->json([
            'from' => $from->toDateString(), 'to' => $to->toDateString(), 'by_category' => $byCat,
            'approved_minor' => (int) $rows->sum('amount_minor'), 'unpaid_minor' => (int) $rows->whereNull('paid_at')->sum('amount_minor'), 'paid_minor' => $paid,
            'pending_count' => Expense::where('business_id', $b->id)->where('status', 'pending')->count(),
            'cash_flow' => ['sales_minor' => $sales, 'expenses_paid_minor' => $paid, 'net_minor' => $sales - $paid],
        ]);
    }

    /** CSV for the accountant. Cells that start with = + - @ are prefixed so a spreadsheet never runs them as formulas. */
    public function export(Request $r): Response
    {
        $this->allowWide($r, self::READERS);
        $safe = fn ($v) => preg_match('/^[=+\-@\t\r]/', (string) $v) ? "'".$v : (string) $v;
        $out = fopen('php://temp', 'r+');
        fputcsv($out, ['Date', 'Category', 'Supplier', 'Description', 'Amount (GHS)', 'Status', 'Paid on', 'Paid by', 'Receipt link']);
        foreach ($this->filtered($r)->orderBy('incurred_on')->orderBy('id')->get() as $e) {
            fputcsv($out, [$e->incurred_on->toDateString(), $safe($e->category->name), $safe($e->supplier?->name), $safe($e->description), number_format($e->amount_minor / 100, 2, '.', ''), $e->status, $e->paid_at?->toDateString(), $e->paid_method, $safe($e->attachment_url)]);
        }
        rewind($out);
        $csv = stream_get_contents($out);
        $this->audit($r, 'expense.exported');

        return response($csv, 200, ['Content-Type' => 'text/csv; charset=UTF-8', 'Content-Disposition' => 'attachment; filename="expenses.csv"']);
    }
}
