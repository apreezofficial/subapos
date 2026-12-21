<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\User;

class FreshStartTest extends \Tests\TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        $this->artisan('migrate', ['--force' => true]); // a real database, not the transaction the other tests share
        Business::create(['name' => 'Old Place', 'slug' => 'old-place', 'type' => 'restaurant', 'plan' => 'trial']);
        User::create(['name' => 'Old', 'email' => 'demo@pastapos.test', 'password' => 'password', 'business_id' => 1, 'role' => 'owner']);
    }

    public function test_it_refuses_without_force_and_with_weak_input(): void
    {
        $this->artisan('pastapos:fresh', ['--admin-email' => 'a@b.co', '--admin-password' => 'long-enough-pass'])->assertFailed();
        $this->artisan('pastapos:fresh', ['--force' => true, '--admin-email' => 'a@b.co', '--admin-password' => 'short'])->assertFailed();
        $this->artisan('pastapos:fresh', ['--force' => true, '--demo' => true, '--admin-email' => 'a@b.co', '--admin-password' => 'long-enough-pass', '--demo-password' => 'x'])->assertFailed();
        $this->assertSame(1, Business::count()); // nothing was wiped
    }

    public function test_it_wipes_and_sets_up_the_admin_and_a_demo_restaurant(): void
    {
        $this->artisan('pastapos:fresh', ['--force' => true, '--demo' => true, '--admin-email' => 'boss@ggs.test', '--admin-password' => 'long-enough-pass', '--demo-password' => 'demo-pass-1'])->assertSuccessful();

        $this->assertNull(User::where('email', 'demo@pastapos.test')->first()); // the old data is gone
        $this->assertSame(1, Business::count());
        $this->assertSame('platform', User::where('email', 'boss@ggs.test')->value('role'));
        $b = Business::firstOrFail();
        $this->assertSame(45, $b->products()->where('is_extra', false)->count()); // 30 dishes and 15 small chops
        $this->assertSame(8, $b->users()->count());
        $this->assertCount(8, $b->floorTables);
        $this->postJson('/api/auth/login', ['email' => 'cashier@demo.pastapos.com', 'password' => 'demo-pass-1'])->assertOk()->assertJsonStructure(['token']);
    }
}
