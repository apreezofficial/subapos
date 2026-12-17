<?php

namespace App\Http\Controllers\Dashboard;

use App\Models\Order;
use App\Services\PusherNotifier;
use App\Support\Roles;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TicketController extends DashboardController
{
    /** Kitchen: move one station's ticket forward. The whole order becomes Ready only when every station is Ready. */
    public function advance(Request $r, Order $order, string $station): JsonResponse
    {
        $this->allow($r, Roles::FLOOR);
        $this->ownedOrder($r, $order);
        abort_if($order->status === 'picked_up', 409, 'This order was already collected.');
        $ticket = $order->tickets()->where('station', $station)->firstOrFail();

        if ($ticket->status === 'queued') $ticket->update(['status' => 'preparing', 'started_at' => now()]);
        elseif ($ticket->status === 'preparing') $ticket->update(['status' => 'ready', 'ready_at' => now()]);
        else abort(409, 'This ticket is already ready.');

        $from = $order->status;
        $order->update(['status' => $order->statusFromTickets()]);
        $this->audit($r, 'ticket.advance', $order, ['station' => $station, 'to' => $ticket->status, 'order_from' => $from, 'order_to' => $order->status]);

        if ($from !== $order->status) app(PusherNotifier::class)->orderUpdated($order);

        return response()->json(['data' => $order->fresh(['items', 'tickets'])]);
    }
}
