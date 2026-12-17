<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\Totp;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Two-step sign-in with an authenticator app. After the password is right, a user who has it switched on gets a short-lived
 * challenge instead of a token, and trades it plus a 6-digit code (or a one-time recovery code) for the token.
 */
class MfaController extends Controller
{
    private const CHALLENGE_SECONDS = 300;
    private const MAX_TRIES = 5;

    /** Called by login when the password is right and two-step is on. */
    public static function challengeFor(User $user): string
    {
        $nonce = Str::random(24);
        Cache::put("mfa:challenge:$nonce", 0, self::CHALLENGE_SECONDS);

        return Crypt::encryptString(json_encode(['u' => $user->id, 'n' => $nonce, 'exp' => now()->timestamp + self::CHALLENGE_SECONDS]));
    }

    public function verify(Request $r): JsonResponse
    {
        $d = $r->validate(['challenge' => 'required|string', 'code' => 'required|string|max:20']);
        try {
            $c = json_decode(Crypt::decryptString($d['challenge']), true, 512, JSON_THROW_ON_ERROR);
        } catch (\Throwable) {
            throw ValidationException::withMessages(['code' => 'Sign in again.']);
        }
        $key = 'mfa:challenge:'.($c['n'] ?? '');
        $tries = Cache::get($key);
        if ($tries === null || ($c['exp'] ?? 0) < now()->timestamp || $tries >= self::MAX_TRIES) throw ValidationException::withMessages(['code' => 'That sign-in took too long or had too many tries. Sign in again.']);

        $user = User::where('is_active', true)->find($c['u'] ?? 0);
        if (! $user || ! $user->mfa_enabled || ! $this->accept($user, $d['code'])) {
            Cache::increment($key);
            throw ValidationException::withMessages(['code' => 'That code is not right.']);
        }
        Cache::forget($key);

        return response()->json(['token' => $user->createToken('web')->plainTextToken, 'user' => $user->fresh(), 'business' => $user->business?->load('storefront')]);
    }

    /** Start enrolling: a fresh secret to put into the authenticator app. Not active until confirmed. */
    public function setup(Request $r): JsonResponse
    {
        $u = $r->user();
        abort_if($u->mfa_enabled, 409, 'Two-step sign-in is already on.');
        $secret = Totp::secret();
        $u->update(['mfa_secret' => $secret]);

        return response()->json(['secret' => $secret, 'uri' => Totp::uri(config('mfa.issuer'), $u->email, $secret)]);
    }

    public function enable(Request $r): JsonResponse
    {
        $u = $r->user();
        abort_if($u->mfa_enabled, 409, 'Two-step sign-in is already on.');
        abort_unless($u->mfa_secret, 422, 'Start the setup first.');
        $d = $r->validate(['code' => 'required|string|max:10']);
        $step = Totp::verify($u->mfa_secret, $d['code']);
        if ($step === null) throw ValidationException::withMessages(['code' => 'That code is not right. Check the time on your phone and try again.']);

        $codes = collect(range(1, 8))->map(fn () => strtolower(Str::random(4).'-'.Str::random(4)))->all();
        $u->update(['mfa_enabled_at' => now(), 'mfa_last_step' => $step, 'mfa_recovery_codes' => array_map(fn ($c) => hash('sha256', $c), $codes)]);
        $u->tokens()->where('id', '!=', $u->currentAccessToken()->id)->delete(); // other devices sign in again with the new protection

        return response()->json(['enabled' => true, 'recovery_codes' => $codes]); // shown once
    }

    public function disable(Request $r): JsonResponse
    {
        $u = $r->user();
        abort_unless($u->mfa_enabled, 409, 'Two-step sign-in is not on.');
        abort_if($u->role === 'platform' && config('mfa.platform_required'), 403, 'The platform console always needs two-step sign-in.');
        $d = $r->validate(['password' => 'required|string', 'code' => 'required|string|max:20']);
        if (! Hash::check($d['password'], $u->password) || ! $this->accept($u, $d['code'])) throw ValidationException::withMessages(['code' => 'The password or code is not right.']);
        $u->update(['mfa_secret' => null, 'mfa_enabled_at' => null, 'mfa_recovery_codes' => null, 'mfa_last_step' => null]);
        $u->tokens()->where('id', '!=', $u->currentAccessToken()->id)->delete();

        return response()->json(['enabled' => false]);
    }

    /** A 6-digit code (never twice: the step must be newer than the last one used) or a one-time recovery code. */
    private function accept(User $u, string $code): bool
    {
        $code = trim($code);
        if (preg_match('/^\d{3}\s?\d{3}$/', $code)) {
            $step = Totp::verify($u->mfa_secret, $code);
            if ($step === null || ($u->mfa_last_step !== null && $step <= $u->mfa_last_step)) return false;
            $u->update(['mfa_last_step' => $step]);

            return true;
        }
        $hash = hash('sha256', strtolower($code));
        $codes = $u->mfa_recovery_codes ?? [];
        if (! in_array($hash, $codes, true)) return false;
        $u->update(['mfa_recovery_codes' => array_values(array_diff($codes, [$hash]))]);

        return true;
    }
}
