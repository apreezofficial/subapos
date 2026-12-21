<?php

namespace Tests\Feature;

use App\Models\Business;

class SampleMenuTest extends ApiTestCase
{
    private function register(array $extra = [])
    {
        return $this->postJson('/api/auth/register', array_merge(['name' => 'Kofi', 'email' => 'kofi'.rand(1, 9999).'@new.test', 'password' => 'a-good-password', 'business_name' => 'Kofi Chop Bar'], $extra));
    }

    public function test_choosing_the_sample_menu_at_sign_up_fills_the_menu_and_not_choosing_leaves_it_empty(): void
    {
        $this->register(['sample_menu' => true])->assertCreated();
        $mine = Business::where('slug', 'kofi-chop-bar')->firstOrFail();
        $this->assertSame(45, $mine->products()->where('is_extra', false)->count());
        $this->assertSame(15, $mine->products()->where('is_extra', true)->count());
        $this->assertCount(45, $this->getJson('/api/stores/kofi-chop-bar')->json('products'));

        $this->register(['business_name' => 'Empty Kitchen', 'sample_menu' => false])->assertCreated();
        $this->assertSame(0, Business::where('slug', 'empty-kitchen')->firstOrFail()->products()->count());
    }

    public function test_the_sample_menu_can_be_added_later_but_never_over_real_dishes(): void
    {
        $token = $this->register()->json('token');
        $h = ['Authorization' => "Bearer $token"];
        $this->postJson('/api/dashboard/products/sample', [], $h)->assertCreated();
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/dashboard/products/sample', [], $h)->assertStatus(409);
        $this->app['auth']->forgetGuards();
        $this->assertSame(60, $this->getJson('/api/dashboard/products', $h)->assertOk()->json('data') ? count($this->getJson('/api/dashboard/products', $h)->json('data')) : 0);
    }
}
