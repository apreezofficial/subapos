<?php

namespace Tests\Feature;

class StoreStoryTest extends ApiTestCase
{
    public function test_the_owner_writes_the_about_and_visit_words_and_the_public_page_shows_them(): void
    {
        $this->putJson('/api/dashboard/storefront/story', [
            'about_text' => 'Family kitchen since 2019.', 'highlights' => ['Fresh every morning', 'Free parking'],
            'address' => '12 Oxford Street, Osu', 'map_link' => 'https://maps.google.com/?q=Osu', 'visit_note' => 'Enter from the side gate.',
            'game_title' => 'Spin and win', 'game_text' => 'Spin after your order for a surprise.', 'game_sound' => false,
        ], $this->owner())->assertOk();
        $store = $this->getJson('/api/stores/a-plus-restaurant')->assertOk()->json('store');
        $this->assertSame('Family kitchen since 2019.', $store['about']);
        $this->assertSame(['Fresh every morning', 'Free parking'], $store['highlights']);
        $this->assertSame('12 Oxford Street, Osu', $store['address']);
        $this->assertFalse($store['game_sound']);
    }

    public function test_only_owners_and_managers_edit_it_and_links_must_be_web_addresses(): void
    {
        $this->putJson('/api/dashboard/storefront/story', ['about_text' => 'x'], $this->login('cashier@pastapos.test'))->assertForbidden();
        $this->putJson('/api/dashboard/storefront/story', ['map_link' => 'not a link'], $this->owner())->assertUnprocessable();
    }
}
