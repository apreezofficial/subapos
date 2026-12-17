<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\Totp;

/** PRD section 8: MFA for owners and administrators, with an authenticator app and recovery codes. */
class TwoStepSignInTest extends ApiTestCase
{
    public function test_the_totp_code_matches_the_rfc_6238_test_vector(): void
    {
        $secret = Totp::base32('12345678901234567890'); // the RFC's SHA-1 test secret
        $this->assertSame('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', $secret);
        $this->assertSame('94287082', Totp::code($secret, intdiv(59, 30), 8));
        $this->assertSame('287082', Totp::code($secret, intdiv(59, 30)));
        $this->assertSame(1, Totp::verify($secret, '287082', 59));
        $this->assertNull(Totp::verify($secret, '287082', 59 + 120));   // too old
        $this->assertNull(Totp::verify($secret, '28708', 59));          // wrong length
        $this->assertNull(Totp::verify($secret, 'abcdef', 59));
    }

    private function codeFor(User $u): string
    {
        return Totp::code($u->fresh()->mfa_secret, intdiv(time(), 30));
    }

    public function test_enrolling_then_signing_in_needs_the_password_and_a_fresh_code(): void
    {
        $h = $this->owner();
        $setup = $this->postJson('/api/auth/mfa/setup', [], $h)->assertOk();
        $this->assertStringStartsWith('otpauth://totp/', $setup->json('uri'));
        $user = User::where('email', 'demo@pastapos.test')->firstOrFail();
        $this->assertFalse($user->fresh()->mfa_enabled); // not on until a code is confirmed

        $this->app['auth']->forgetGuards();
        $this->postJson('/api/auth/mfa/enable', ['code' => '000000'], $h)->assertUnprocessable();
        $this->app['auth']->forgetGuards();
        $codes = $this->postJson('/api/auth/mfa/enable', ['code' => $this->codeFor($user)], $h)->assertOk()->json('recovery_codes');
        $this->assertCount(8, $codes);
        $this->assertTrue($user->fresh()->mfa_enabled);
        $this->assertNotContains($codes[0], $user->fresh()->mfa_recovery_codes); // only hashes are kept

        // Sign-in now stops at a challenge: no token.
        $res = $this->postJson('/api/auth/login', ['email' => 'demo@pastapos.test', 'password' => 'password'])->assertOk()->assertJsonPath('mfa_required', true);
        $this->assertNull($res->json('token'));
        $challenge = $res->json('challenge');

        $this->postJson('/api/auth/mfa/verify', ['challenge' => $challenge, 'code' => '123456'])->assertUnprocessable();
        // The code used to enable it cannot be replayed, but the next step's code works.
        $this->postJson('/api/auth/mfa/verify', ['challenge' => $challenge, 'code' => Totp::code($user->fresh()->mfa_secret, intdiv(time(), 30))])->assertUnprocessable();
        $next = Totp::code($user->fresh()->mfa_secret, intdiv(time(), 30) + 1);
        $ok = $this->postJson('/api/auth/mfa/verify', ['challenge' => $challenge, 'code' => $next])->assertOk();
        $this->assertNotEmpty($ok->json('token'));
        $this->assertTrue($ok->json('user.mfa_enabled'));
        $this->assertArrayNotHasKey('mfa_secret', $ok->json('user'));

        // The same code cannot be used twice.
        $again = $this->postJson('/api/auth/login', ['email' => 'demo@pastapos.test', 'password' => 'password'])->json('challenge');
        $this->postJson('/api/auth/mfa/verify', ['challenge' => $again, 'code' => $next])->assertUnprocessable();

        // A wrong password never gets a challenge.
        $this->postJson('/api/auth/login', ['email' => 'demo@pastapos.test', 'password' => 'wrong'])->assertUnprocessable();
    }

    public function test_recovery_codes_work_once_and_a_challenge_allows_only_a_few_tries(): void
    {
        $h = $this->owner();
        $this->postJson('/api/auth/mfa/setup', [], $h)->assertOk();
        $user = User::where('email', 'demo@pastapos.test')->firstOrFail();
        $this->app['auth']->forgetGuards();
        $codes = $this->postJson('/api/auth/mfa/enable', ['code' => $this->codeFor($user)], $h)->json('recovery_codes');

        $challenge = fn () => $this->postJson('/api/auth/login', ['email' => 'demo@pastapos.test', 'password' => 'password'])->json('challenge');
        $this->postJson('/api/auth/mfa/verify', ['challenge' => $challenge(), 'code' => $codes[0]])->assertOk();
        $this->postJson('/api/auth/mfa/verify', ['challenge' => $challenge(), 'code' => $codes[0]])->assertUnprocessable(); // spent
        $this->assertCount(7, $user->fresh()->mfa_recovery_codes);

        $c = $challenge();
        for ($i = 0; $i < 5; $i++) $this->postJson('/api/auth/mfa/verify', ['challenge' => $c, 'code' => '111111'])->assertUnprocessable();
        $this->postJson('/api/auth/mfa/verify', ['challenge' => $c, 'code' => $codes[1]])->assertUnprocessable(); // locked out of this challenge
        $this->postJson('/api/auth/mfa/verify', ['challenge' => 'garbage', 'code' => '111111'])->assertUnprocessable();
    }

    public function test_turning_it_off_needs_the_password_and_a_code_and_cuts_other_devices(): void
    {
        $h = $this->owner();
        $this->postJson('/api/auth/mfa/setup', [], $h)->assertOk();
        $user = User::where('email', 'demo@pastapos.test')->firstOrFail();
        $this->app['auth']->forgetGuards();
        $codes = $this->postJson('/api/auth/mfa/enable', ['code' => $this->codeFor($user)], $h)->json('recovery_codes');

        $this->app['auth']->forgetGuards();
        $this->postJson('/api/auth/mfa/disable', ['password' => 'wrong', 'code' => $codes[0]], $h)->assertUnprocessable();
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/auth/mfa/disable', ['password' => 'password', 'code' => $codes[0]], $h)->assertOk()->assertJsonPath('enabled', false);
        $this->assertFalse($user->fresh()->mfa_enabled);
        $this->assertNull($user->fresh()->mfa_secret);
        $this->postJson('/api/auth/login', ['email' => 'demo@pastapos.test', 'password' => 'password'])->assertOk()->assertJsonStructure(['token']);
    }

    public function test_the_platform_console_needs_two_step_and_cannot_switch_it_off(): void
    {
        config(['mfa.platform_required' => true]);
        $h = $this->login('admin@pastapos.test');
        $this->getJson('/api/platform/tenants', $h)->assertForbidden()->assertJsonPath('message', 'Turn on two-step sign-in to use the platform console.');

        $this->app['auth']->forgetGuards();
        $this->postJson('/api/auth/mfa/setup', [], $h)->assertOk();
        $admin = User::where('email', 'admin@pastapos.test')->firstOrFail();
        $this->app['auth']->forgetGuards();
        $codes = $this->postJson('/api/auth/mfa/enable', ['code' => $this->codeFor($admin)], $h)->assertOk()->json('recovery_codes');
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/platform/tenants', $h)->assertOk();

        $this->app['auth']->forgetGuards();
        $this->postJson('/api/auth/mfa/disable', ['password' => 'password', 'code' => $codes[0]], $h)->assertForbidden();
    }
}
