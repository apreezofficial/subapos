<?php

namespace App\Http\Controllers\Public;

use App\Http\Controllers\Controller;
use App\Services\PaystackWebhookService;
use App\Services\WebhookService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WebhookController extends Controller
{
    public function handle(string $provider, Request $r, WebhookService $mock, PaystackWebhookService $paystack): JsonResponse
    {
        abort_unless(in_array($provider, ['mock', 'paystack'], true), 404);

        if ($provider === 'paystack') {
            [$status, $body] = $paystack->handle($r->getContent(), $r->ip(), $r->header('x-paystack-signature'), $r->header('paystack-signature'));
        } else {
            abort_unless(config('payments.provider') === 'mock', 404); // the mock endpoint is for the sandbox only
            [$status, $body] = $mock->handle($r->getContent(), $r->header('X-Signature'));
        }

        return response()->json($body, $status);
    }
}
