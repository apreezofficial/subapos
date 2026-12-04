<?php

namespace Tests\Feature;

use Database\Seeders\DemoSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

abstract class ApiTestCase extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DemoSeeder::class);
    }

    protected function owner(): array
    {
        $token = $this->postJson('/api/auth/login', ['email' => 'demo@subapos.test', 'password' => 'password'])->json('token');
        return ['Authorization' => "Bearer $token"];
    }
}
