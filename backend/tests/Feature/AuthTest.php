<?php

namespace Tests\Feature;

use App\Models\Business;

class AuthTest extends ApiTestCase
{
    public function test_register_creates_business_storefront_and_prizes(): void
    {
        $res = $this->postJson('/api/auth/register', [
            'name' => 'Kofi', 'email' => 'kofi@example.com', 'password' => 'secret-pass-1',
            'business_name' => 'Kofi Chop Bar', 'business_type' => 'restaurant',
        ])->assertCreated()->assertJsonStructure(['token', 'user', 'business' => ['slug', 'storefront']]);

        $b = Business::where('slug', 'kofi-chop-bar')->firstOrFail();
        $this->assertSame(4, $b->spinPrizes()->count());
        $this->assertSame('owner', $res->json('user.role'));
    }

    public function test_slug_is_unique(): void
    {
        $payload = ['name' => 'A', 'password' => 'secret-pass-1', 'business_name' => 'A Plus Restaurant'];
        $res = $this->postJson('/api/auth/register', $payload + ['email' => 'a@example.com'])->assertCreated();
        $this->assertSame('a-plus-restaurant-2', $res->json('business.slug'));
    }

    public function test_login_and_me(): void
    {
        $this->getJson('/api/auth/me')->assertUnauthorized();
        $this->getJson('/api/auth/me', $this->owner())->assertOk()->assertJsonPath('business.slug', 'a-plus-restaurant');
        $this->postJson('/api/auth/login', ['email' => 'demo@pastapos.test', 'password' => 'wrong'])->assertUnprocessable();
    }
}
