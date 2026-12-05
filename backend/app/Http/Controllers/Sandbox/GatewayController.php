<?php

namespace App\Http\Controllers\Sandbox;

use App\Http\Controllers\Controller;
use App\Models\GatewayTransaction;
use App\Models\PaymentAttempt;
use App\Services\WebhookService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/** Sandbox payment provider: play the provider's side to exercise every verification path. Only exists when PAYMENTS_PROVIDER=mock. */
class GatewayController extends Controller
{
    public function act(string $txn, Request $r, WebhookService $webhooks): JsonResponse
    {
        abort_unless(config('payments.provider') === 'mock', 404); // the sandbox provider only exists in mock mode
        $g = GatewayTransaction::where('txn_id', $txn)->firstOrFail();
        $attempt = PaymentAttempt::where('provider_txn_id', $txn)->firstOrFail();
        $action = (string) $r->input('action');

        $send = function (?string $eventId = null) use ($webhooks, $txn): array {
            $raw = json_encode(['eventId' => $eventId ?? 'evt_'.Str::random(10), 'txnId' => $txn, 'type' => 'payment.updated']);
            return $webhooks->handle($raw, WebhookService::sign($raw))[1];
        };

        switch ($action) {
            case 'approve': $g->update(['status' => 'success']); return response()->json(['results' => [$send()]]);
            case 'decline': $g->update(['status' => 'failed']); return response()->json(['results' => [$send()]]);
            case 'approve_wrong_amount': $g->update(['status' => 'success', 'amount_minor' => max(0, $g->amount_minor - 1)]); return response()->json(['results' => [$send()]]);
            case 'approve_late': $attempt->intent->update(['expires_at' => now()->subSecond()]); $g->update(['status' => 'success']); return response()->json(['results' => [$send()]]);
            case 'replay':
                $g->update(['status' => 'success']);
                $same = 'evt_replay_'.$txn;
                return response()->json(['results' => [$send($same), $send($same), $send()]]);
            case 'forged':
                $raw = json_encode(['eventId' => 'evt_'.Str::random(10), 'txnId' => $txn]);
                return response()->json(['results' => [$webhooks->handle($raw, str_repeat('0', 64))[1]]]);
        }
        return response()->json(['error' => 'Unknown action'], 400);
    }
}
