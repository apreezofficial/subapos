<?php

namespace App\Http\Controllers\Public;

use App\Http\Controllers\Controller;
use App\Services\WebhookService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WebhookController extends Controller
{
    public function handle(string $provider, Request $r, WebhookService $webhooks): JsonResponse
    {
        abort_unless($provider === 'mock', 404);
        [$status, $body] = $webhooks->handle($r->getContent(), $r->header('X-Signature'));

        return response()->json($body, $status);
    }
}
