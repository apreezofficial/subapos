<?php

namespace Tests\Feature;

use App\Models\Business;

/** The Spin-It game is off by default and only the owner can turn it on. */
class SpinGameTest extends ApiTestCase
{
    public function test_the_game_is_hidden_and_refused_until_the_owner_turns_it_on(): void
    {
        $this->assertFalse($this->getJson('/api/stores/a-plus-restaurant')->json('store.spin_enabled'));
        $this->postJson('/api/stores/a-plus-restaurant/spin')->assertNotFound();

        $this->putJson('/api/dashboard/ordering', ['spin_enabled' => true], $this->owner())->assertOk();
        $this->assertTrue($this->getJson('/api/stores/a-plus-restaurant')->json('store.spin_enabled'));
        $this->postJson('/api/stores/a-plus-restaurant/spin')->assertOk()->assertJsonStructure(['prize', 'reward_token']);
    }

    public function test_turning_it_off_stops_an_earlier_reward_from_being_used(): void
    {
        $this->putJson('/api/dashboard/ordering', ['spin_enabled' => true], $this->owner())->assertOk();
        $token = $this->postJson('/api/stores/a-plus-restaurant/spin')->json('reward_token');
        $this->putJson('/api/dashboard/ordering', ['spin_enabled' => false], $this->owner())->assertOk();
        $this->assertNull(app(\App\Services\SpinService::class)->redeem(Business::firstOrFail(), $token));
    }
}
