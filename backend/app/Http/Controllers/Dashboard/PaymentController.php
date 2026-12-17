<?php

namespace App\Http\Controllers\Dashboard;

use App\Models\CheckoutIntent;
use App\Models\PaymentAttempt;
use App\Models\PaymentException;
use App\Models\Refund;
use App\Support\TableToken;
use App\Support\Roles;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PaymentController extends DashboardController
{
    /** Finance view: attempts, open exceptions, refunds and a simple reconciliation summary. */
    public function index(Request $r): JsonResponse
    {
        $this->allowWide($r, Roles::FINANCE);
        $b = $this->business($r);
        $attempts = PaymentAttempt::whereHas('intent', fn ($q) => $q->where('business_id', $b->id))->with('intent:id,reference,order_id')->latest('id')->limit(100)->get();
        $settled = $attempts->whereIn('status', ['verified', 'partially_refunded', 'refunded']);

        return response()->json([
            'payments' => $attempts,
            'exceptions' => PaymentException::whereHas('intent', fn ($q) => $q->where('business_id', $b->id))->latest('id')->get(),
            'refunds' => Refund::whereHas('order', fn ($q) => $q->where('business_id', $b->id))->latest('id')->limit(50)->get(),
            'reconciliation' => [
                'verified_minor' => (int) $settled->sum('amount_minor'),
                'verified_count' => $settled->count(),
                'pending_count' => $attempts->where('status', 'pending')->count(),
                'open_exceptions' => PaymentException::whereHas('intent', fn ($q) => $q->where('business_id', $b->id))->where('resolved', false)->count(),
                'open_disputes' => \App\Models\PaymentDispute::where('business_id', $b->id)->whereIn('status', ['open', 'evidence_submitted'])->count(),
                'orders_without_payment' => $b->orders()->whereDoesntHave('checkoutIntent.attempts', fn ($q) => $q->whereIn('status', ['verified', 'partially_refunded', 'refunded']))->count(),
            ],
        ]);
    }

    public function resolve(Request $r, PaymentException $exception): JsonResponse
    {
        $this->allowWide($r, ['owner', 'manager']);
        abort_unless(CheckoutIntent::whereKey($exception->checkout_intent_id)->where('business_id', $this->business($r)->id)->exists(), 404);
        $d = $r->validate(['resolution' => 'required|in:refunded,dismissed']);
        $exception->update(['resolved' => true]);
        if ($d['resolution'] === 'refunded') PaymentAttempt::where('provider_txn_id', $exception->txn_id)->update(['status' => 'refunded']);
        $this->audit($r, 'exception.resolved', $exception, $d);

        return response()->json(['exception' => $exception->fresh()]);
    }

    /** Signed table tokens for printing QR codes. */
    public function qrTokens(Request $r): JsonResponse
    {
        $this->allow($r, Roles::FLOOR);
        $slug = $this->business($r)->slug;
        $n = min(max((int) $r->query('tables', 8), 1), 100);

        return response()->json(['tokens' => collect(range(1, $n))->mapWithKeys(fn ($t) => [(string) $t => TableToken::sign($slug, (string) $t)])]);
    }
}
