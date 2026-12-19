<?php

namespace App\Http\Controllers\Dashboard;

use App\Models\Business;
use App\Support\Roles;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

/** Opening hours, holiday closures, pausing online orders, preparation time and the busy cap (PRD WEB-12, ORD-02). */
class OrderingController extends DashboardController
{
    public function show(Request $r): JsonResponse
    {
        $this->allowWide($r, Roles::MANAGERS);

        return response()->json($this->payload($this->business($r)));
    }

    public function update(Request $r): JsonResponse
    {
        $this->allowWide($r, Roles::MANAGERS);
        $b = $this->business($r);
        $d = $r->validate([
            'orders_paused' => 'sometimes|boolean', 'prep_minutes' => 'sometimes|integer|min:1|max:240',
            'max_active_orders' => 'sometimes|nullable|integer|min:1|max:500', 'timezone' => ['sometimes', 'timezone:all'],
            'reservations_enabled' => 'sometimes|boolean', 'spin_enabled' => 'sometimes|boolean', 'reservation_lead_minutes' => 'sometimes|integer|min:0|max:10080', 'reservation_max_days' => 'sometimes|integer|min:1|max:365',
            'reservation_minutes' => 'sometimes|integer|min:15|max:480', 'cancellation_policy' => 'sometimes|nullable|string|max:500',
            'opening_hours' => ['sometimes', 'nullable', 'array', function (string $a, mixed $v, \Closure $fail) {
                if ($v !== null && ($e = $this->hoursError($v))) $fail($e);
            }],
        ]);
        $b->update($d);
        $this->audit($r, 'ordering.updated', $b, array_keys($d));

        return response()->json($this->payload($b->fresh()));
    }

    private function payload(Business $b): array
    {
        return ['orders_paused' => $b->orders_paused, 'opening_hours' => $b->opening_hours, 'timezone' => $b->timezone, 'prep_minutes' => (int) $b->prep_minutes, 'max_active_orders' => $b->max_active_orders, 'reservations_enabled' => $b->reservations_enabled, 'spin_enabled' => (bool) $b->spin_enabled, 'reservation_lead_minutes' => $b->reservation_lead_minutes, 'reservation_max_days' => $b->reservation_max_days, 'reservation_minutes' => $b->reservation_minutes, 'cancellation_policy' => $b->cancellation_policy, 'state' => $b->orderingState(), 'open_now' => $b->isOpenNow()];
    }

    /** Hours look like {mon: [{open: "08:00", close: "21:00"}], ..., holidays: {"2026-12-25": []}}. Returns a message when they do not. */
    private function hoursError(array $h): ?string
    {
        $windows = fn ($w) => is_array($w) && count($w) <= 3 && collect($w)->every(fn ($x) => is_array($x) && ! Validator::make($x, ['open' => ['required', 'regex:/^([01]\d|2[0-3]):[0-5]\d$/'], 'close' => ['required', 'regex:/^([01]\d|2[0-3]):[0-5]\d$/']])->fails() && $x['open'] < $x['close']);
        foreach (Business::DAYS as $day) if (array_key_exists($day, $h) && ! $windows($h[$day])) return "Check the opening times for {$day}: each needs an open time before its close time (up to 3 per day).";
        foreach ($h['holidays'] ?? [] as $date => $w) if (! preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $date) || ! $windows($w)) return "Check the closure or special hours for {$date}.";
        if (array_diff(array_keys($h), [...Business::DAYS, 'holidays'])) return 'Unknown day in the opening hours.';

        return null;
    }
}
