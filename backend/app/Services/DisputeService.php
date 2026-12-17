<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\OutboxEvent;
use App\Models\PaymentAttempt;
use App\Models\PaymentDispute;

/**
 * Chargebacks (PRD PAY-07). A dispute flags the payment and the order and tells finance, and it never touches the order's items,
 * totals or the original payment record: history is kept, the dispute is a separate row with its own outcome.
 */
class DisputeService
{
    /** Finds the payment attempt for a provider reference (the transaction id, or our checkout reference). */
    public function attemptFor(string $reference): ?PaymentAttempt
    {
        return PaymentAttempt::where('provider_txn_id', $reference)->first()
            ?? PaymentAttempt::whereHas('intent', fn ($q) => $q->where('reference', $reference))->first();
    }

    public function open(PaymentAttempt $attempt, int $amountMinor, ?string $reason, string $source, ?string $providerRef = null, ?int $userId = null, ?\DateTimeInterface $dueAt = null): PaymentDispute
    {
        $intent = $attempt->intent;
        if ($providerRef && ($existing = PaymentDispute::where('business_id', $intent->business_id)->where('provider_ref', $providerRef)->first())) return $existing; // a resent webhook

        $order = $intent->order_id ? \App\Models\Order::find($intent->order_id) : null;
        $d = PaymentDispute::create([
            'business_id' => $intent->business_id, 'payment_attempt_id' => $attempt->id, 'order_id' => $order?->id, 'provider_ref' => $providerRef, 'source' => $source,
            'amount_minor' => min($amountMinor, (int) $attempt->amount_minor), 'reason' => $reason, 'status' => 'open', 'due_at' => $dueAt, 'created_by' => $userId,
        ]);
        $order?->update(['payment_status' => 'disputed']);
        OutboxEvent::create(['business_id' => $intent->business_id, 'type' => 'dispute.opened', 'payload' => ['dispute_id' => $d->id, 'order_id' => $order?->id, 'amount_minor' => $d->amount_minor]]);
        AuditLog::create(['business_id' => $intent->business_id, 'user_id' => $userId, 'action' => 'dispute.opened', 'subject_type' => 'PaymentDispute', 'subject_id' => $d->id, 'meta' => ['source' => $source, 'amount_minor' => $d->amount_minor]]);

        return $d;
    }

    /** Records the outcome. Won: the payment stands. Lost: the money was taken back by the card network, shown as a chargeback. */
    public function resolve(PaymentDispute $d, bool $won, ?string $note, ?int $userId): PaymentDispute
    {
        $d->update(['status' => $won ? 'won' : 'lost', 'resolved_at' => now(), 'resolution_note' => $note]);
        $d->order?->update(['payment_status' => $won ? 'verified' : 'chargeback']);
        AuditLog::create(['business_id' => $d->business_id, 'user_id' => $userId, 'action' => 'dispute.'.($won ? 'won' : 'lost'), 'subject_type' => 'PaymentDispute', 'subject_id' => $d->id, 'meta' => ['note' => $note]]);

        return $d->fresh();
    }
}
