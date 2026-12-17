<?php

namespace App\Http\Controllers\Dashboard;

use App\Models\Order;
use App\Models\PaymentDispute;
use App\Services\DisputeService;
use App\Support\Roles;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Chargebacks and disputes. Finance (owner, manager, accountant) records and documents them; only the owner or a manager settles the outcome. */
class DisputeController extends DashboardController
{
    public function __construct(private DisputeService $disputes) {}

    public function index(Request $r): JsonResponse
    {
        $this->allowWide($r, Roles::FINANCE);

        return response()->json(['data' => PaymentDispute::where('business_id', $this->business($r)->id)->with('order:id,code,total_minor')->latest('id')->limit(100)->get()]);
    }

    /** For a dispute the bank or card network told you about outside the payment provider. Refers to a paid order. */
    public function store(Request $r): JsonResponse
    {
        $this->allowWide($r, Roles::FINANCE);
        $b = $this->business($r);
        $d = $r->validate(['order_id' => 'required|integer', 'amount_minor' => 'nullable|integer|min:1', 'reason' => 'required|string|max:190']);
        $order = Order::where('business_id', $b->id)->findOrFail($d['order_id']);
        $attempt = $order->checkoutIntent?->attempts()->whereIn('status', ['verified', 'partially_refunded', 'refunded'])->latest('id')->first();
        abort_unless($attempt, 422, 'That order has no verified payment to dispute.');
        abort_if(PaymentDispute::where('order_id', $order->id)->whereIn('status', ['open', 'evidence_submitted'])->exists(), 409, 'This order already has an open dispute.');

        return response()->json(['data' => $this->disputes->open($attempt, (int) ($d['amount_minor'] ?? $order->total_minor), $d['reason'], 'manual', null, $r->user()->id)], 201);
    }

    public function evidence(Request $r, PaymentDispute $dispute): JsonResponse
    {
        $this->allowWide($r, Roles::FINANCE);
        abort_unless($dispute->business_id === $this->business($r)->id, 404);
        abort_unless(in_array($dispute->status, ['open', 'evidence_submitted'], true), 409, 'This dispute is already settled.');
        $d = $r->validate(['evidence' => 'required|string|max:4000']);
        $dispute->update(['evidence' => trim(($dispute->evidence ? $dispute->evidence."\n\n" : '').now()->toDateTimeString().' '.$r->user()->name.': '.$d['evidence']), 'status' => 'evidence_submitted']);
        $this->audit($r, 'dispute.evidence', $dispute);

        return response()->json(['data' => $dispute->fresh()]);
    }

    public function resolve(Request $r, PaymentDispute $dispute): JsonResponse
    {
        $this->allowWide($r, Roles::MANAGERS);
        abort_unless($dispute->business_id === $this->business($r)->id, 404);
        abort_unless(in_array($dispute->status, ['open', 'evidence_submitted'], true), 409, 'This dispute is already settled.');
        $d = $r->validate(['outcome' => 'required|in:won,lost', 'note' => 'nullable|string|max:190']);

        return response()->json(['data' => $this->disputes->resolve($dispute, $d['outcome'] === 'won', $d['note'] ?? null, $r->user()->id)]);
    }
}
