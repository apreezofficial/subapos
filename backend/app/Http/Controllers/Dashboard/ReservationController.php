<?php

namespace App\Http\Controllers\Dashboard;

use App\Models\FloorTable;
use App\Models\Reservation;
use App\Services\ReservationService;
use App\Support\Roles;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;

/** Staff view of reservations: the day's list, booking by phone, seating tables, check-in, cancellation and no-shows. */
class ReservationController extends DashboardController
{
    private const STAFF = [Roles::OWNER, Roles::MANAGER, Roles::CASHIER, Roles::WAITER];

    public function __construct(private ReservationService $svc) {}

    public function index(Request $r): JsonResponse
    {
        $this->allow($r, self::STAFF);
        $b = $this->business($r);
        $day = $r->filled('date') ? Carbon::parse($r->query('date'), $b->timezone) : now($b->timezone);
        $q = Reservation::where('business_id', $b->id)->with('table:id,label,capacity')
            ->whereBetween('starts_at', [$day->copy()->startOfDay()->utc(), $day->copy()->endOfDay()->utc()])->orderBy('starts_at');
        $this->branchScoped($q, $r);

        return response()->json(['data' => $q->get(), 'date' => $day->toDateString(), 'timezone' => $b->timezone, 'settings' => $b->only(['reservations_enabled', 'reservation_lead_minutes', 'reservation_max_days', 'reservation_minutes', 'cancellation_policy'])]);
    }

    /** A booking taken by staff (phone, walk-in). It is confirmed straight away. */
    public function store(Request $r): JsonResponse
    {
        $this->allow($r, self::STAFF);
        $b = $this->business($r);
        $d = $r->validate([
            'name' => 'required|string|max:120', 'phone' => 'required|string|max:30', 'party_size' => 'required|integer|min:1|max:100', 'starts_at' => 'required|date',
            'duration_minutes' => 'nullable|integer|min:15|max:480', 'notes' => 'nullable|string|max:500',
            'floor_table_id' => ['nullable', Rule::exists('floor_tables', 'id')->where('business_id', $b->id)],
        ]);
        $res = $this->svc->create($b, $d + ['branch_id' => $r->user()->branch_id], 'staff', $r->user()->id, 'confirmed');
        $this->audit($r, 'reservation.created', $res);

        return response()->json(['data' => $res->load('table:id,label,capacity')], 201);
    }

    /** Move a booking: another table, time or party size. The clash check runs again. */
    public function update(Request $r, Reservation $reservation): JsonResponse
    {
        $this->allow($r, self::STAFF);
        $b = $this->business($r);
        $this->mine($r, $reservation);
        abort_unless(in_array($reservation->status, Reservation::ACTIVE, true), 409, 'This booking is closed.');
        $d = $r->validate([
            'floor_table_id' => ['sometimes', 'nullable', Rule::exists('floor_tables', 'id')->where('business_id', $b->id)], 'party_size' => 'sometimes|integer|min:1|max:100',
            'starts_at' => 'sometimes|date', 'duration_minutes' => 'sometimes|integer|min:15|max:480', 'notes' => 'sometimes|nullable|string|max:500',
        ]);
        \Illuminate\Support\Facades\DB::transaction(function () use ($b, $reservation, $d) {
            $start = isset($d['starts_at']) ? Carbon::parse($d['starts_at'], $b->timezone) : $reservation->starts_at;
            $end = isset($d['starts_at']) || isset($d['duration_minutes']) ? $start->copy()->addMinutes((int) ($d['duration_minutes'] ?? $reservation->starts_at->diffInMinutes($reservation->ends_at))) : $reservation->ends_at;
            $table = array_key_exists('floor_table_id', $d) ? $d['floor_table_id'] : $reservation->floor_table_id;
            $this->svc->assertFits($b, $table, (int) ($d['party_size'] ?? $reservation->party_size), $start, $end, $reservation->id);
            $reservation->update(['floor_table_id' => $table, 'party_size' => $d['party_size'] ?? $reservation->party_size, 'starts_at' => $start, 'ends_at' => $end, 'notes' => array_key_exists('notes', $d) ? $d['notes'] : $reservation->notes]);
        });
        $this->audit($r, 'reservation.updated', $reservation, array_keys($d));

        return response()->json(['data' => $reservation->fresh('table:id,label,capacity')]);
    }

    /** confirm (a public request, once a table is chosen), arrive (check-in), complete, no_show, cancel. */
    public function transition(Request $r, Reservation $reservation, string $action): JsonResponse
    {
        $this->allow($r, self::STAFF);
        $this->mine($r, $reservation);
        $map = ['confirm' => ['requested', 'confirmed'], 'arrive' => ['confirmed', 'arrived'], 'complete' => ['arrived', 'completed'], 'no_show' => ['confirmed', 'no_show'], 'cancel' => [['requested', 'confirmed', 'arrived'], 'cancelled']];
        abort_unless(isset($map[$action]), 404);
        [$from, $to] = $map[$action];
        abort_unless(in_array($reservation->status, (array) $from, true), 409, "A {$reservation->status} booking cannot be moved to {$to}.");
        if ($action === 'confirm') abort_unless($reservation->floor_table_id, 422, 'Choose a table before confirming.');
        $reservation->update(['status' => $to]);
        // A guest who has arrived holds their table; a finished, cancelled or missed booking lets it go. Nothing is ordered here.
        if ($reservation->floor_table_id) {
            $tbl = FloorTable::find($reservation->floor_table_id);
            if ($action === 'arrive' && $tbl?->state === 'available') $tbl->update(['state' => 'reserved', 'version' => $tbl->version + 1]);
            if (in_array($action, ['complete', 'no_show', 'cancel'], true) && $tbl?->state === 'reserved') $tbl->update(['state' => 'available', 'version' => $tbl->version + 1]);
        }
        $this->audit($r, "reservation.{$action}", $reservation);

        return response()->json(['data' => $reservation->fresh('table:id,label,capacity')]);
    }

    private function mine(Request $r, Reservation $res): void
    {
        abort_unless($res->business_id === $this->business($r)->id, 404);
        abort_if($r->user()->branch_id !== null && $res->branch_id !== null && $res->branch_id !== $r->user()->branch_id, 404);
    }
}
