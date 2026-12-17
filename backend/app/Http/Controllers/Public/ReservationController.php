<?php

namespace App\Http\Controllers\Public;

use App\Http\Controllers\Controller;
use App\Models\Business;
use App\Models\Reservation;
use App\Services\ReservationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

/** A guest asks for a table. The request waits for staff to confirm it and choose the table; it never creates an order. */
class ReservationController extends Controller
{
    public function request(string $slug, Request $r, ReservationService $svc): JsonResponse
    {
        $b = Business::where('slug', $slug)->firstOrFail();
        abort_unless($b->reservations_enabled && $b->acceptsOrders(), 403, 'This restaurant is not taking table requests.');
        $d = $r->validate(['name' => 'required|string|max:120', 'phone' => 'required|string|min:7|max:30', 'party_size' => 'required|integer|min:1|max:30', 'starts_at' => 'required|date', 'notes' => 'nullable|string|max:300']);
        $start = Carbon::parse($d['starts_at'], $b->timezone);
        abort_if($start->lt(now()->addMinutes($b->reservation_lead_minutes)), 422, "Please book at least {$b->reservation_lead_minutes} minutes ahead.");
        abort_if($start->gt(now()->addDays($b->reservation_max_days)), 422, "We take bookings up to {$b->reservation_max_days} days ahead.");
        abort_unless($b->isOpenNow($start), 422, 'We are closed at that time. Check our opening hours.');
        // One open request per phone number at a time keeps the queue from being flooded.
        abort_if(Reservation::where('business_id', $b->id)->where('phone', $d['phone'])->where('status', 'requested')->where('starts_at', '>', now())->exists(), 429, 'You already have a request waiting. We will contact you soon.');

        $res = $svc->create($b, $d, 'public', null, 'requested');

        return response()->json(['reservation' => $this->present($res), 'token' => $res->public_token, 'policy' => $b->cancellation_policy], 201);
    }

    public function show(string $token): JsonResponse
    {
        $res = Reservation::where('public_token', $token)->firstOrFail();

        return response()->json(['reservation' => $this->present($res), 'policy' => $res->business?->cancellation_policy]);
    }

    public function cancel(string $token): JsonResponse
    {
        $res = Reservation::where('public_token', $token)->firstOrFail();
        abort_unless(in_array($res->status, ['requested', 'confirmed'], true) && $res->starts_at->isFuture(), 409, 'This booking can no longer be cancelled here. Please call us.');
        $res->update(['status' => 'cancelled']);

        return response()->json(['reservation' => $this->present($res->fresh())]);
    }

    private function present(Reservation $r): array
    {
        return ['id' => $r->id, 'name' => $r->name, 'party_size' => $r->party_size, 'starts_at' => $r->starts_at, 'status' => $r->status, 'timezone' => $r->business?->timezone ?? 'Africa/Accra'];
    }
}
