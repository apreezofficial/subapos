<?php

namespace App\Services;

use App\Models\Business;
use App\Models\FloorTable;
use App\Models\Reservation;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Table reservations (PRD TAB-12/13). A booking holds a table for a time window and never creates an order: food is ordered
 * and paid for separately, so nothing reaches the kitchen from a reservation. Checking for a clash and saving happen in one
 * transaction, with the table row locked, so two staff cannot give out the same table at the same time.
 */
class ReservationService
{
    /** Checks capacity and clashes for a table and time window. $except is a reservation being edited. */
    public function assertFits(Business $b, ?int $tableId, int $party, Carbon $start, Carbon $end, ?int $except = null): void
    {
        if (! $tableId) return;
        $table = FloorTable::where('business_id', $b->id)->lockForUpdate()->find($tableId);
        if (! $table) throw ValidationException::withMessages(['floor_table_id' => 'That table does not exist.']);
        if ($table->state === 'unavailable') throw ValidationException::withMessages(['floor_table_id' => 'That table is not in use.']);
        if ($party > $table->capacity) throw ValidationException::withMessages(['party_size' => "Table {$table->label} seats {$table->capacity}."]);
        $clash = Reservation::where('floor_table_id', $tableId)->whereIn('status', Reservation::ACTIVE)->when($except, fn ($q) => $q->where('id', '!=', $except))
            ->where('starts_at', '<', $end)->where('ends_at', '>', $start)->exists();
        if ($clash) throw ValidationException::withMessages(['floor_table_id' => "Table {$table->label} is already booked at that time."]);
    }

    public function create(Business $b, array $d, string $source, ?int $userId, string $status): Reservation
    {
        $start = Carbon::parse($d['starts_at'], $b->timezone); // a time typed without an offset is the restaurant's local time
        $end = $start->copy()->addMinutes((int) ($d['duration_minutes'] ?? $b->reservation_minutes));

        return DB::transaction(function () use ($b, $d, $source, $userId, $status, $start, $end) {
            $this->assertFits($b, $d['floor_table_id'] ?? null, (int) $d['party_size'], $start, $end);

            return Reservation::create([
                'business_id' => $b->id, 'branch_id' => $d['branch_id'] ?? null, 'floor_table_id' => $d['floor_table_id'] ?? null,
                'name' => $d['name'], 'phone' => $d['phone'], 'party_size' => $d['party_size'], 'starts_at' => $start, 'ends_at' => $end,
                'status' => $status, 'notes' => $d['notes'] ?? null, 'source' => $source, 'created_by' => $userId, 'public_token' => \Illuminate\Support\Str::random(32),
            ]);
        });
    }
}
