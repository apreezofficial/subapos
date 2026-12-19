<?php

namespace App\Services;

use App\Models\Business;
use App\Models\SpinPrize;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Str;

/** Server-side Spin-It: the server picks the prize and signs it so checkout can trust it. */
class SpinService
{
    public const TTL_MINUTES = 60;

    /** @return array{prize: SpinPrize, token: ?string} */
    public function spin(Business $business): array
    {
        abort_unless($business->spin_enabled, 404, 'The spin game is not on.');
        $prizes = $business->spinPrizes()->get();
        abort_if($prizes->isEmpty(), 404, 'No prizes configured.');

        $roll = random_int(1, max(1, (int) $prizes->sum('weight')));
        $prize = $prizes->first(function (SpinPrize $p) use (&$roll) {
            $roll -= $p->weight;
            return $roll <= 0;
        }) ?? $prizes->last();

        if ($prize->kind === 'none') {
            return ['prize' => $prize, 'token' => null];
        }

        $nonce = (string) Str::uuid();
        Cache::put("spin:$nonce", true, now()->addMinutes(self::TTL_MINUTES));

        $token = Crypt::encryptString(json_encode([
            'b' => $business->id, 'k' => $prize->kind, 'v' => (float) $prize->value, 'n' => $nonce,
        ]));

        return ['prize' => $prize, 'token' => $token];
    }

    /** Validates and consumes a reward token. Returns ['kind' => ..., 'value' => ...] or null. */
    public function redeem(Business $business, ?string $token): ?array
    {
        if (! $token || ! $business->spin_enabled) return null;
        try {
            $p = json_decode(Crypt::decryptString($token), true, 512, JSON_THROW_ON_ERROR);
        } catch (\Throwable) {
            return null;
        }
        if (($p['b'] ?? null) !== $business->id || ! Cache::pull("spin:{$p['n']}")) return null;

        return ['kind' => $p['k'], 'value' => (float) $p['v'], 'nonce' => $p['n']];
    }

    /** Gives a reward back when the checkout it was applied to is rejected, so the customer doesn't lose a one-time prize. */
    public function restore(string $nonce): void
    {
        Cache::put("spin:$nonce", true, now()->addMinutes(self::TTL_MINUTES));
    }
}
