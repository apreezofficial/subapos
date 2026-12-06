<?php

namespace App\Services;

use App\Models\Order;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Best-effort fan-out of order events: Pusher Channels for open dashboards, Pusher Beams for push notifications on
 * staff phones. Plain REST calls, so no SDK is needed. Nothing here may ever fail or slow down an order.
 */
class PusherNotifier
{
    public function channelsOn(): bool
    {
        $c = config('services.pusher');
        return ! empty($c['app_id']) && ! empty($c['key']) && ! empty($c['secret']) && ! empty($c['cluster']);
    }

    public function beamsOn(): bool
    {
        $c = config('services.pusher');
        return ! empty($c['beams_instance_id']) && ! empty($c['beams_secret_key']);
    }

    /** Beams user id every staff device of a store signs in as. Must match the Next token route. */
    public static function beamsUser(string $slug): string
    {
        return 'store-'.$slug;
    }

    public function orderPaid(Order $order): void
    {
        $order->loadMissing('business');
        $slug = $order->business->slug;
        $this->channel($slug, 'order.created', $this->payload($order, 'created'));
        if (in_array($order->channel, ['online', 'qr'], true)) {
            $who = $order->customer_name ?: 'A customer';
            $this->push($slug, 'New '.($order->channel === 'qr' ? 'table' : 'online').' order', '#'.$order->tag.' · '.$who.' · GH₵'.number_format((float) $order->total, 2), '/dashboard/kitchen');
        }
    }

    public function orderUpdated(Order $order): void
    {
        $order->loadMissing('business');
        $slug = $order->business->slug;
        $this->channel($slug, 'order.updated', $this->payload($order, 'updated'));
        if ($order->status === 'ready') {
            $this->push($slug, 'Order ready', '#'.$order->tag.' is ready to call out', '/dashboard/pickup');
        }
    }

    private function payload(Order $o, string $kind): array
    {
        return ['id' => $o->code, 'tag' => (string) $o->tag, 'status' => $o->status, 'total' => (float) $o->total, 'source' => $o->channel, 'customer' => ['name' => $o->customer_name], 'kind' => $kind];
    }

    private function channel(string $slug, string $event, array $data): void
    {
        if (! $this->channelsOn()) return;
        $c = config('services.pusher');
        try {
            $path = '/apps/'.$c['app_id'].'/events';
            $body = json_encode(['name' => $event, 'channels' => ['store-'.$slug], 'data' => json_encode($data)]);
            $q = ['auth_key' => $c['key'], 'auth_timestamp' => (string) time(), 'auth_version' => '1.0', 'body_md5' => md5($body)];
            ksort($q);
            $qs = urldecode(http_build_query($q));
            $q['auth_signature'] = hash_hmac('sha256', "POST\n{$path}\n{$qs}", $c['secret']);
            Http::timeout(4)->withBody($body, 'application/json')->post("https://api-{$c['cluster']}.pusher.com{$path}?".http_build_query($q))->throw();
        } catch (\Throwable $e) {
            Log::warning('pusher channels failed', ['error' => $e->getMessage()]);
        }
    }

    private function push(string $slug, string $title, string $body, string $link): void
    {
        if (! $this->beamsOn()) return;
        $c = config('services.pusher');
        try {
            $id = $c['beams_instance_id'];
            Http::timeout(4)->withToken($c['beams_secret_key'])
                ->post("https://{$id}.pushnotifications.pusher.com/publish_api/v1/instances/{$id}/publishes/users", [
                    'users' => [self::beamsUser($slug)],
                    'web' => ['notification' => ['title' => $title, 'body' => $body, 'deep_link' => $link]],
                ])->throw();
        } catch (\Throwable $e) {
            Log::warning('pusher beams failed', ['error' => $e->getMessage()]);
        }
    }
}
