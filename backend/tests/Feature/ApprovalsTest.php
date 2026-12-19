<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\Order;
use App\Models\User;

/** Manager PIN approvals: a cashier's device can do a sensitive thing only with a manager's PIN, once. */
class ApprovalsTest extends ApiTestCase
{
    private function cashier(): array
    {
        return $this->login('cashier@pastapos.test'); // seeded demo cashier: no manager rights
    }

    private function approve(array $h, string $pin = '1234')
    {
        $this->app['auth']->forgetGuards();
        return $this->postJson('/api/dashboard/approvals', ['pin' => $pin], $h);
    }

    private function cashOrder(): Order
    {
        $o = $this->owner();
        $this->postJson('/api/dashboard/shift/open', ['float_minor' => 0], $o)->assertCreated();
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/dashboard/orders', ['method' => 'cash', 'items' => $this->items('Assorted Meat Noodles')], $o)->assertCreated();

        return Order::firstOrFail();
    }

    public function test_the_right_pin_gives_a_token_and_a_wrong_one_is_refused_and_audited(): void
    {
        $c = $this->cashier();

        $this->approve($c)->assertOk()->assertJsonPath('approved', true)->assertJsonPath('approver.role', 'owner')->assertJsonStructure(['token', 'expires_in']);
        $this->approve($c, '0000')->assertForbidden()->assertJsonPath('code', 'NEEDS_APPROVAL');
        $this->approve($c, 'abcd')->assertUnprocessable();
        $this->assertDatabaseHas('audit_logs', ['action' => 'approval.denied']);
        $this->assertDatabaseHas('audit_logs', ['action' => 'approval.granted']);
    }

    public function test_a_pin_that_nobody_set_approves_nothing(): void
    {
        User::where('email', 'demo@pastapos.test')->update(['pin_hash' => null]);

        $this->approve($this->cashier())->assertForbidden();
    }

    public function test_a_cashier_cannot_refund_alone_but_can_with_a_managers_token_used_once(): void
    {
        $order = $this->cashOrder();
        $c = $this->cashier();
        $url = "/api/dashboard/orders/{$order->id}/refund";

        $this->postJson($url, ['reason' => 'cold', 'amount_minor' => 1000], $c)->assertForbidden();

        $token = $this->approve($c)->json('token');
        $this->app['auth']->forgetGuards();
        $this->postJson($url, ['reason' => 'cold', 'amount_minor' => 1000], $c + ['X-Approval-Token' => $token])->assertOk();

        // The same token cannot be reused for another refund.
        $this->app['auth']->forgetGuards();
        $this->postJson($url, ['reason' => 'again', 'amount_minor' => 1000], $c + ['X-Approval-Token' => $token])->assertForbidden();
        $this->assertSame(1000, $order->fresh()->refunded_minor);
    }

    public function test_expired_forged_and_other_business_tokens_are_refused(): void
    {
        $order = $this->cashOrder();
        $c = $this->cashier();
        $url = "/api/dashboard/orders/{$order->id}/refund";

        $token = $this->approve($c)->json('token');
        $this->travel(3)->minutes(); // past the 2 minute window
        $this->app['auth']->forgetGuards();
        $this->postJson($url, ['reason' => 'late', 'amount_minor' => 1000], $c + ['X-Approval-Token' => $token])->assertForbidden();
        $this->travelBack();

        $this->app['auth']->forgetGuards();
        $this->postJson($url, ['reason' => 'x', 'amount_minor' => 1000], $c + ['X-Approval-Token' => 'not-a-token'])->assertForbidden();

        // A token minted for another business does not work here.
        $other = Business::create(['name' => 'Other', 'slug' => 'other']);
        $foreign = \Illuminate\Support\Facades\Crypt::encryptString(json_encode(['b' => $other->id, 'n' => 'abc', 'exp' => now()->timestamp + 100]));
        \Illuminate\Support\Facades\Cache::put('approval:abc', true, 100);
        $this->app['auth']->forgetGuards();
        $this->postJson($url, ['reason' => 'x', 'amount_minor' => 1000], $c + ['X-Approval-Token' => $foreign])->assertForbidden();
        $this->assertSame(0, $order->fresh()->refunded_minor);
    }

    public function test_a_big_discount_needs_the_approval_and_closing_a_shift_too(): void
    {
        $c = $this->cashier();
        $this->postJson('/api/dashboard/shift/open', ['float_minor' => 0], $c)->assertCreated();
        $body = ['method' => 'cash', 'items' => $this->items('Assorted Meat Noodles'), 'discount' => ['type' => 'percent', 'value' => 25, 'reason' => 'Regular']];

        $this->postJson('/api/dashboard/orders', $body, $c)->assertForbidden();
        $t = $this->approve($c)->json('token');
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/dashboard/orders', $body, $c + ['X-Approval-Token' => $t])->assertCreated()->assertJsonPath('data.total_minor', 12000);

        $this->app['auth']->forgetGuards();
        $this->postJson('/api/dashboard/shift/close', ['counted_minor' => 12000], $c)->assertForbidden();
        $t2 = $this->approve($c)->json('token');
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/dashboard/shift/close', ['counted_minor' => 12000], $c + ['X-Approval-Token' => $t2])->assertOk();
    }

    public function test_managers_set_their_own_pin_others_cannot_and_the_hash_never_leaks(): void
    {
        $c = $this->cashier();
        $this->putJson('/api/dashboard/approvals/pin', ['pin' => '5555'], $c)->assertForbidden();

        $o = $this->owner();
        $this->putJson('/api/dashboard/approvals/pin', ['pin' => '123'], $o)->assertUnprocessable(); // too short
        $this->app['auth']->forgetGuards();
        $this->putJson('/api/dashboard/approvals/pin', ['pin' => '5555'], $o)->assertOk();
        $this->approve($c, '1234')->assertForbidden(); // the old PIN no longer works
        $this->approve($c, '5555')->assertOk();

        $me = $this->getJson('/api/auth/me', $this->owner())->assertOk()->getContent();
        $this->assertStringNotContainsString('pin_hash', $me);
        $this->assertStringNotContainsString('5555', $me);
    }

    public function test_registering_with_a_pin_makes_the_new_owner_an_approver(): void
    {
        $res = $this->postJson('/api/auth/register', ['name' => 'Kofi', 'email' => 'kofi@example.com', 'password' => 'secret-pass-1', 'business_name' => 'Kofi Chop Bar', 'pin' => '4321'])->assertCreated();
        $h = ['Authorization' => 'Bearer '.$res->json('token')];

        $this->app['auth']->forgetGuards();
        $this->postJson('/api/dashboard/approvals', ['pin' => '4321'], $h)->assertOk();
    }

    public function test_logos_can_be_small_uploaded_images_but_not_scripts_or_huge_files(): void
    {
        $h = $this->owner();
        $png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

        $this->putJson('/api/dashboard/storefront', ['logo_url' => $png], $h)->assertOk();
        $this->app['auth']->forgetGuards();
        $this->putJson('/api/dashboard/storefront', ['logo_url' => 'https://cdn.example.com/logo.png'], $this->owner())->assertOk();
        $this->app['auth']->forgetGuards();
        $this->putJson('/api/dashboard/storefront', ['logo_url' => 'javascript:alert(1)'], $this->owner())->assertUnprocessable();
        $this->app['auth']->forgetGuards();
        $this->putJson('/api/dashboard/storefront', ['logo_url' => 'data:text/html;base64,PHNjcmlwdD4='], $this->owner())->assertUnprocessable();
        $this->app['auth']->forgetGuards();
        $this->putJson('/api/dashboard/storefront', ['logo_url' => 'data:image/png;base64,'.str_repeat('A', 310000)], $this->owner())->assertUnprocessable();
    }

    public function test_the_spin_response_includes_the_prize_value_for_the_wheel(): void
    {
        \App\Models\Business::query()->update(['spin_enabled' => true]); // the game is off by default
        $biz = Business::where('slug', 'a-plus-restaurant')->first();
        $biz->spinPrizes()->delete();
        $biz->spinPrizes()->create(['label' => 'GH₵ 5', 'kind' => 'amount', 'value' => 5, 'weight' => 1]);

        $this->postJson('/api/stores/a-plus-restaurant/spin')->assertOk()->assertJsonPath('prize.value', 5)->assertJsonPath('prize.kind', 'amount');
    }

    public function test_checkout_status_exposes_what_the_front_end_needs_and_nothing_secret(): void
    {
        $id = $this->intent($this->items('Banku'))->json('intent.public_id');
        $txn = $this->startPay($id)->json('attempt.txn_id');

        $open = $this->getJson("/api/checkouts/$id")->assertOk();
        $this->assertSame($txn, $open->json('attempt.txn_id'), 'the sandbox transaction id is shown while a mock payment is open');
        $this->assertSame('mock', $open->json('attempt.provider'));

        $this->gateway($txn, 'approve');
        $done = $this->getJson("/api/checkouts/$id")->assertOk();
        $this->assertSame('momo', $done->json('order.payment_method'));
        $this->assertEquals(40, $done->json('order.total'));
        $this->assertArrayNotHasKey('txn_id', $done->json('attempt') ?? []);
    }

    public function test_table_tokens_can_be_verified_publicly_and_forgeries_fail(): void
    {
        $token = $this->getJson('/api/dashboard/qr-tokens?tables=5', $this->owner())->json('tokens.4');

        $this->getJson("/api/stores/a-plus-restaurant/table-token/verify?table=4&t=$token")->assertOk()->assertJsonPath('valid', true);
        $this->getJson("/api/stores/a-plus-restaurant/table-token/verify?table=5&t=$token")->assertOk()->assertJsonPath('valid', false);
        $this->getJson('/api/stores/a-plus-restaurant/table-token/verify?table=4&t=forged')->assertOk()->assertJsonPath('valid', false);
    }

    public function test_the_audit_trail_is_for_managers_and_names_the_actor(): void
    {
        $h = $this->owner();
        $this->postJson('/api/dashboard/shift/open', ['float_minor' => 100], $h)->assertCreated();
        $this->app['auth']->forgetGuards();

        $res = $this->getJson('/api/dashboard/audit', $this->owner())->assertOk();
        $this->assertSame('Demo Owner', $res->json('data.0.actor'));
        $this->assertSame('shift.open', $res->json('data.0.action'));

        $this->app['auth']->forgetGuards();
        $this->getJson('/api/dashboard/audit', $this->login('kitchen@pastapos.test'))->assertForbidden();
    }

    public function test_the_shift_endpoint_also_returns_recent_closed_shifts(): void
    {
        $h = $this->owner();
        $this->postJson('/api/dashboard/shift/open', ['float_minor' => 5000], $h)->assertCreated();
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/dashboard/shift/close', ['counted_minor' => 4900], $this->owner())->assertOk();
        $this->app['auth']->forgetGuards();

        $res = $this->getJson('/api/dashboard/shift', $this->owner())->assertOk()->assertJsonPath('shift', null);
        $this->assertSame(-100, $res->json('history.0.variance_minor'));
    }
}
