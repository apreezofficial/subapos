<?php

namespace Tests\Feature;

use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;

/** Paid orders fan out to Pusher Channels (open dashboards) and Beams (phones); it never blocks or breaks an order. */
class PusherTest extends ApiTestCase
{
    private function enable(): void
    {
        config(['services.pusher' => ['app_id' => '123', 'key' => 'k', 'secret' => 's', 'cluster' => 'eu', 'beams_instance_id' => 'inst', 'beams_secret_key' => 'bs']]);
    }

    public function test_a_published_online_order_triggers_a_signed_channels_event_and_a_beams_push(): void
    {
        $this->enable();
        Http::fake(['*' => Http::response(['ok' => true], 200)]);
        $this->paid($this->items('Beef Stew', 1));
        $this->artisan('outbox:publish')->assertSuccessful();

        Http::assertSent(fn (Request $r) => str_starts_with($r->url(), 'https://api-eu.pusher.com/apps/123/events?')
            && str_contains($r->url(), 'auth_signature=') && str_contains($r->url(), 'body_md5=')
            && json_decode($r->body(), true)['channels'] === ['store-a-plus-restaurant']
            && json_decode($r->body(), true)['name'] === 'order.created');
        Http::assertSent(fn (Request $r) => str_contains($r->url(), 'inst.pushnotifications.pusher.com')
            && $r->hasHeader('Authorization', 'Bearer bs')
            && $r['users'] === ['store-a-plus-restaurant']
            && str_starts_with($r['web']['notification']['title'], 'New'));
    }

    public function test_the_channels_signature_is_valid_for_the_body_that_was_sent(): void
    {
        $this->enable();
        Http::fake(['*' => Http::response([], 200)]);
        $this->paid($this->items('Beef Stew', 1));
        $this->artisan('outbox:publish');

        Http::assertSent(function (Request $r) {
            if (! str_contains($r->url(), 'api-eu.pusher.com')) return false;
            parse_str(parse_url($r->url(), PHP_URL_QUERY), $q);
            $sig = $q['auth_signature']; unset($q['auth_signature']);
            ksort($q);
            $expect = hash_hmac('sha256', "POST\n/apps/123/events\n".urldecode(http_build_query($q)), 's');
            return hash_equals($expect, $sig) && $q['body_md5'] === md5($r->body());
        });
    }

    public function test_pusher_outage_never_breaks_publishing_and_nothing_is_sent_when_unconfigured(): void
    {
        $this->enable();
        Http::fake(['*' => Http::response('down', 500)]);
        $this->paid($this->items('Beef Stew', 1));
        $this->artisan('outbox:publish')->assertSuccessful();

        config(['services.pusher' => []]);
        Http::fake();
        $this->paid($this->items('Beef Stew', 1));
        $this->artisan('outbox:publish')->assertSuccessful();
        Http::assertNothingSent();
    }
}
