<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Business;
use App\Models\Order;
use App\Models\StaffInvitation;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/** PRD section 2: invitations that expire, role changes that cut off access at once, and branch-limited staff. */
class StaffTest extends ApiTestCase
{
    private function invite(array $headers, array $body = [])
    {
        return $this->postJson('/api/dashboard/staff/invitations', $body + ['email' => 'new.person@example.com', 'role' => 'cashier'], $headers);
    }

    /** One test uses several people's tokens; the auth guard remembers the last user unless it is reset before each request. */
    private function h(array $headers): array
    {
        $this->app['auth']->forgetGuards();

        return $headers;
    }

    private function tokenOf(string $link): string
    {
        return basename($link);
    }

    public function test_an_invitation_creates_an_account_once_and_only_a_hash_is_stored(): void
    {
        $res = $this->invite($this->owner(), ['name' => 'New Person'])->assertCreated()->assertJsonPath('invitation.role', 'cashier');
        $token = $this->tokenOf($res->json('link'));

        $this->assertDatabaseMissing('staff_invitations', ['token_hash' => $token]);
        $this->assertDatabaseHas('staff_invitations', ['token_hash' => StaffInvitation::hash($token)]);

        $this->getJson("/api/invitations/$token")->assertOk()->assertJsonPath('invitation.role_label', 'Cashier')->assertJsonPath('invitation.business', 'A Plus Restaurant');

        $this->postJson("/api/invitations/$token", ['name' => 'New Person', 'password' => 'short'])->assertUnprocessable();
        $this->postJson("/api/invitations/$token", ['name' => 'New Person', 'password' => 'a-good-password'])->assertCreated()->assertJsonPath('user.role', 'cashier')->assertJsonStructure(['token']);
        $this->assertDatabaseHas('users', ['email' => 'new.person@example.com', 'role' => 'cashier', 'is_active' => 1]);
        $this->login('new.person@example.com', 'a-good-password');

        // Used once: the same link is dead, and so is a replayed request.
        $this->getJson("/api/invitations/$token")->assertStatus(410);
        $this->postJson("/api/invitations/$token", ['name' => 'Again', 'password' => 'another-password'])->assertStatus(410);
        $this->assertSame(1, User::where('email', 'new.person@example.com')->count());
    }

    public function test_invitations_expire_and_can_be_cancelled_or_replaced(): void
    {
        $owner = $this->owner();
        $token = $this->tokenOf($this->invite($owner)->json('link'));

        $this->travel(8)->days();
        $this->getJson("/api/invitations/$token")->assertStatus(410);
        $this->postJson("/api/invitations/$token", ['name' => 'Late', 'password' => 'a-good-password'])->assertStatus(410);
        $this->travelBack();

        $first = $this->tokenOf($this->invite($this->h($owner), ['email' => 'two@example.com'])->json('link'));
        $second = $this->tokenOf($this->invite($this->h($owner), ['email' => 'two@example.com'])->json('link'));
        $this->getJson("/api/invitations/$first")->assertStatus(410); // replaced by the newer one
        $this->getJson("/api/invitations/$second")->assertOk();

        $id = StaffInvitation::where('email', 'two@example.com')->pending()->value('id');
        $this->deleteJson("/api/dashboard/staff/invitations/$id", [], $this->h($owner))->assertOk();
        $this->getJson("/api/invitations/$second")->assertStatus(410);
        $this->getJson('/api/invitations/not-a-real-token')->assertNotFound();

        // An address that already has an account cannot be invited.
        $this->invite($this->h($owner), ['email' => 'cashier@pastapos.test'])->assertUnprocessable();
    }

    public function test_who_may_manage_whom(): void
    {
        $owner = $this->owner();
        // The owner makes a manager through an invitation.
        $t = $this->tokenOf($this->invite($this->h($owner), ['email' => 'boss@example.com', 'role' => 'manager'])->json('link'));
        $this->postJson("/api/invitations/$t", ['name' => 'Boss', 'password' => 'a-good-password'])->assertCreated();
        $manager = $this->login('boss@example.com', 'a-good-password');

        // A manager can invite staff but not another manager.
        $this->invite($this->h($manager), ['email' => 'c1@example.com'])->assertCreated();
        $this->invite($this->h($manager), ['email' => 'm2@example.com', 'role' => 'manager'])->assertForbidden();
        $this->invite($this->h($manager), ['email' => 'o2@example.com', 'role' => 'owner'])->assertUnprocessable(); // there is one owner

        // Nobody below manager opens the staff screen.
        foreach (['cashier@pastapos.test', 'kitchen@pastapos.test', 'accountant@pastapos.test'] as $email) {
            $this->getJson('/api/dashboard/staff', $this->login($email))->assertForbidden();
        }

        // A manager cannot change the owner or themselves; the owner cannot be changed by anyone here.
        $ownerId = User::where('email', 'demo@pastapos.test')->value('id');
        $managerId = User::where('email', 'boss@example.com')->value('id');
        $this->putJson("/api/dashboard/staff/$ownerId", ['is_active' => false], $this->h($manager))->assertForbidden();
        $this->putJson("/api/dashboard/staff/$managerId", ['role' => 'cashier'], $this->h($manager))->assertForbidden();
        $this->putJson("/api/dashboard/staff/$ownerId", ['is_active' => false], $this->h($owner))->assertForbidden();
        $this->postJson("/api/dashboard/staff/$ownerId/password", ['password' => 'a-good-password'], $this->h($manager))->assertForbidden();

        // Another business's people are invisible.
        $other = Business::create(['name' => 'Other', 'slug' => 'other', 'type' => 'restaurant', 'plan' => 'trial']);
        $stranger = User::create(['name' => 'S', 'email' => 's@other.test', 'password' => 'password', 'business_id' => $other->id, 'role' => 'cashier']);
        $this->putJson("/api/dashboard/staff/{$stranger->id}", ['role' => 'waiter'], $this->h($owner))->assertNotFound();
    }

    public function test_changing_a_role_or_turning_someone_off_signs_them_out_at_once(): void
    {
        $owner = $this->owner();
        $cashierId = User::where('email', 'cashier@pastapos.test')->value('id');
        $session = $this->login('cashier@pastapos.test');
        $this->getJson('/api/dashboard/reports/x', $this->h($session))->assertOk(); // a cashier may read the X-report

        // Role change: the old token is gone and the new role applies.
        $this->putJson("/api/dashboard/staff/$cashierId", ['role' => 'kitchen'], $this->h($owner))->assertOk()->assertJsonPath('user.role', 'kitchen');
        $this->assertSame(0, DB::table('personal_access_tokens')->where('tokenable_id', $cashierId)->count());
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/dashboard/reports/x', $this->h($session))->assertUnauthorized();
        $this->getJson('/api/dashboard/reports/x', $this->login('cashier@pastapos.test'))->assertForbidden();
        $this->assertDatabaseHas('audit_logs', ['action' => 'staff.updated']);

        // A change that is not about access (the name) leaves them signed in.
        $stay = $this->login('cashier@pastapos.test');
        $this->putJson("/api/dashboard/staff/$cashierId", ['name' => 'Ama K.'], $this->h($owner))->assertOk();
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/dashboard/orders', $this->h($stay))->assertOk();

        // Turning someone off: tokens are cut, sign-in is refused, and an old token cannot be used either.
        $this->putJson("/api/dashboard/staff/$cashierId", ['is_active' => false], $this->h($owner))->assertOk();
        $this->postJson('/api/auth/login', ['email' => 'cashier@pastapos.test', 'password' => 'password'])->assertUnprocessable();
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/dashboard/orders', $this->h($stay))->assertUnauthorized();

        // Turned back on, they can sign in again.
        $this->putJson("/api/dashboard/staff/$cashierId", ['is_active' => true], $this->h($owner))->assertOk();
        $this->login('cashier@pastapos.test');
    }

    public function test_a_password_reset_signs_the_person_out_and_the_new_password_works(): void
    {
        $id = User::where('email', 'kitchen@pastapos.test')->value('id');
        $old = $this->login('kitchen@pastapos.test');
        $this->postJson("/api/dashboard/staff/$id/password", ['password' => 'short'], $this->owner())->assertUnprocessable();
        $this->postJson("/api/dashboard/staff/$id/password", ['password' => 'brand-new-password'], $this->owner())->assertOk();
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/dashboard/orders', $this->h($old))->assertUnauthorized();
        $this->postJson('/api/auth/login', ['email' => 'kitchen@pastapos.test', 'password' => 'password'])->assertUnprocessable();
        $this->login('kitchen@pastapos.test', 'brand-new-password');
    }

    public function test_branch_limited_staff_only_work_with_their_own_branch(): void
    {
        $owner = $this->owner();
        $biz = Business::where('slug', 'a-plus-restaurant')->firstOrFail();
        $main = $biz->defaultBranch();
        $east = $this->postJson('/api/dashboard/branches', ['name' => 'East Legon'], $this->h($owner))->assertCreated()->json('data.id');
        $this->postJson('/api/dashboard/branches', ['name' => 'East Legon'], $this->h($owner))->assertUnprocessable(); // names are unique
        $this->assertSame($main->id, $biz->branches()->where('is_default', true)->value('id'));

        // An online order lands in the main branch.
        $this->paid($this->items('Banku'));
        $online = Order::firstOrFail();
        $this->assertSame($main->id, $online->branch_id);

        // A cashier who works at East Legon only.
        $cashierId = User::where('email', 'cashier@pastapos.test')->value('id');
        $this->putJson("/api/dashboard/staff/$cashierId", ['branch_id' => $east], $this->h($owner))->assertOk();
        $c = $this->login('cashier@pastapos.test');

        $this->assertCount(0, $this->getJson('/api/dashboard/orders', $this->h($c))->assertOk()->json('data'));
        $this->getJson("/api/dashboard/orders/{$online->id}", $this->h($c))->assertNotFound();
        $this->patchJson("/api/dashboard/orders/{$online->id}/status", ['status' => 'ready'], $this->h($c))->assertNotFound();
        $this->postJson("/api/dashboard/orders/{$online->id}/handover", ['code' => $online->collection_code], $this->h($c))->assertNotFound();

        // Today's numbers follow the branch too: an accountant limited to East Legon sees none of the main branch's sales.
        $accId = User::where('email', 'accountant@pastapos.test')->value('id');
        $this->putJson("/api/dashboard/staff/$accId", ['branch_id' => $east], $this->h($owner))->assertOk();
        $acc = $this->login('accountant@pastapos.test');
        $this->assertSame(0, $this->getJson('/api/dashboard/stats/today', $this->h($acc))->assertOk()->json('orders'));
        $this->assertSame(1, $this->getJson('/api/dashboard/stats/today', $this->h($owner))->assertOk()->json('orders'));

        // Their own sale belongs to East Legon, and their shift is East Legon's.
        $this->postJson('/api/dashboard/shift/open', ['float_minor' => 1000], $this->h($c))->assertCreated();
        $this->assertDatabaseHas('shifts', ['branch_id' => $east]);
        $sale = $this->postJson('/api/dashboard/orders', ['method' => 'cash', 'items' => $this->items('Banku')], $this->h($c))->assertCreated()->json('data.id');
        $this->assertSame($east, Order::findOrFail($sale)->branch_id);
        $this->assertCount(1, $this->getJson('/api/dashboard/orders', $this->h($c))->json('data'));
        $this->getJson('/api/dashboard/reports/x', $this->h($c))->assertOk()->assertJsonPath('transactions', 1);
        $this->assertSame(1, $this->getJson('/api/dashboard/stats/today', $this->h($acc))->assertOk()->json('orders'));

        // The owner, who works across branches, sees both, and the main branch's shift state is separate.
        $this->assertCount(2, $this->getJson('/api/dashboard/orders', $this->h($owner))->json('data'));

        // Business-wide screens are closed to branch-limited staff.
        foreach (['/staff', '/branches', '/payments', '/audit', '/discount-codes'] as $path) {
            $this->assertSame(403, $this->getJson("/api/dashboard$path", $this->h($c))->status(), "GET $path");
        }
        $this->putJson('/api/dashboard/floor-plan', ['tables' => [], 'decor' => []], $this->h($c))->assertForbidden();
    }

    public function test_the_main_branch_cannot_be_switched_off_and_registration_creates_one(): void
    {
        $owner = $this->owner();
        $main = Business::where('slug', 'a-plus-restaurant')->firstOrFail()->defaultBranch();
        $this->putJson("/api/dashboard/branches/{$main->id}", ['is_active' => false], $this->h($owner))->assertUnprocessable();
        $this->putJson("/api/dashboard/branches/{$main->id}", ['address' => '12 Oxford St'], $this->h($owner))->assertOk();

        $this->postJson('/api/auth/register', ['name' => 'Kofi', 'email' => 'kofi@new.test', 'password' => 'a-good-password', 'business_name' => 'Kofi Chop Bar'])->assertCreated();
        $this->assertSame(1, Branch::whereHas('business', fn ($q) => $q->where('slug', 'kofi-chop-bar'))->where('is_default', true)->count());
    }
}
