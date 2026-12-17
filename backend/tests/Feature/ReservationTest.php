<?php

namespace Tests\Feature;

use App\Models\Business;
use App\Models\FloorTable;
use App\Models\Order;
use App\Models\Reservation;
use App\Models\User;
use Illuminate\Support\Carbon;

/** PRD TAB-12 / TAB-13: reservations that never create an order, with no double-booking. */
class ReservationTest extends ApiTestCase
{
    private FloorTable $t1;
    private FloorTable $t2;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo(Carbon::parse('2026-12-14 09:00:00', 'UTC')); // a Monday morning
        $b = Business::firstOrFail();
        $this->t1 = FloorTable::create(['business_id' => $b->id, 'label' => 'R1', 'capacity' => 4, 'state' => 'available', 'zone' => 'Main']);
        $this->t2 = FloorTable::create(['business_id' => $b->id, 'label' => 'R2', 'capacity' => 2, 'state' => 'available', 'zone' => 'Main']);
    }

    private ?array $ownerH = null;

    private function as(array $h): array { $this->app['auth']->forgetGuards(); return $h; }

    /** The owner's headers, signed in once (sign-in is rate limited) with the guard reset for each request. */
    private function oh(): array { $this->ownerH ??= $this->owner(); $this->app['auth']->forgetGuards(); return $this->ownerH; }

    private function book(array $over = [], ?array $h = null)
    {
        return $this->postJson('/api/dashboard/reservations', $over + ['name' => 'Kojo', 'phone' => '0244000111', 'party_size' => 2, 'starts_at' => '2026-12-14 18:00:00', 'floor_table_id' => $this->t1->id], $h ?? $this->oh());
    }

    public function test_a_booking_holds_a_table_without_double_booking_and_never_creates_an_order(): void
    {
        $this->book()->assertCreated()->assertJsonPath('data.status', 'confirmed');
        $this->assertSame(0, Order::count());
        $this->assertDatabaseCount('order_tickets', 0); // nothing reaches the kitchen

        $this->book(['name' => 'Ama', 'starts_at' => '2026-12-14 18:30:00'])->assertUnprocessable()->assertJsonValidationErrors('floor_table_id'); // overlaps
        $this->book(['name' => 'Ama', 'starts_at' => '2026-12-14 19:30:00'])->assertCreated();                                            // right after (90 minutes)
        $this->book(['name' => 'Yaw', 'starts_at' => '2026-12-14 18:30:00', 'floor_table_id' => $this->t2->id])->assertCreated();          // another table, same time
        $this->book(['party_size' => 6, 'starts_at' => '2026-12-15 12:00:00'])->assertUnprocessable()->assertJsonValidationErrors('party_size'); // too big for 4 seats
        $this->book(['floor_table_id' => 99999, 'starts_at' => '2026-12-15 12:00:00'])->assertUnprocessable();

        // Moving a booking runs the clash check again.
        $id = Reservation::where('name', 'Yaw')->value('id');
        $this->putJson("/api/dashboard/reservations/$id", ['floor_table_id' => $this->t1->id], $this->oh())->assertUnprocessable();
        $this->putJson("/api/dashboard/reservations/$id", ['starts_at' => '2026-12-14 21:30:00', 'floor_table_id' => $this->t1->id], $this->oh())->assertOk();

        $this->t2->update(['state' => 'unavailable']);
        $this->book(['starts_at' => '2026-12-16 12:00:00', 'floor_table_id' => $this->t2->id])->assertUnprocessable();
    }

    public function test_the_booking_lifecycle_and_what_it_does_to_the_table(): void
    {
        $id = $this->book()->json('data.id');
        $go = fn (string $a) => $this->postJson("/api/dashboard/reservations/$id/$a", [], $this->oh());

        $go('complete')->assertStatus(409);            // not here yet
        $go('arrive')->assertOk()->assertJsonPath('data.status', 'arrived');
        $this->assertSame('reserved', $this->t1->fresh()->state);
        $this->assertSame(0, Order::count());          // checking in still orders nothing
        $go('no_show')->assertStatus(409);
        $go('complete')->assertOk();
        $this->assertSame('available', $this->t1->fresh()->state);
        $go('cancel')->assertStatus(409);

        $b = $this->book(['starts_at' => '2026-12-14 20:00:00'])->json('data.id');
        $this->postJson("/api/dashboard/reservations/$b/no_show", [], $this->oh())->assertOk()->assertJsonPath('data.status', 'no_show');
        $c = $this->book(['starts_at' => '2026-12-14 20:00:00'])->assertCreated()->json('data.id'); // a no-show frees the slot
        $this->postJson("/api/dashboard/reservations/$c/cancel", [], $this->oh())->assertOk();
        $this->postJson("/api/dashboard/reservations/$c/dance", [], $this->oh())->assertNotFound();

        $day = $this->getJson('/api/dashboard/reservations?date=2026-12-14', $this->oh())->assertOk();
        $this->assertCount(3, $day->json('data'));
    }

    public function test_guests_request_a_table_staff_confirm_it_and_the_guest_can_cancel(): void
    {
        $req = fn (array $o = []) => $this->postJson('/api/stores/a-plus-restaurant/reservations', $o + ['name' => 'Efua', 'phone' => '0244000222', 'party_size' => 3, 'starts_at' => '2026-12-14 19:00:00']);

        $req()->assertForbidden(); // off until the restaurant turns it on
        $this->putJson('/api/dashboard/ordering', ['reservations_enabled' => true, 'cancellation_policy' => 'Cancel up to 2 hours before.', 'reservation_lead_minutes' => 120, 'opening_hours' => ['mon' => [['open' => '10:00', 'close' => '22:00']]]], $this->oh())->assertOk();

        $req(['starts_at' => '2026-12-14 10:00:00'])->assertUnprocessable();  // too soon (lead time)
        $req(['starts_at' => '2027-03-01 19:00:00'])->assertUnprocessable();  // too far ahead
        $req(['starts_at' => '2026-12-14 23:00:00'])->assertUnprocessable();  // closed
        $req(['phone' => '123'])->assertUnprocessable();

        $res = $req()->assertCreated()->assertJsonPath('reservation.status', 'requested')->assertJsonPath('policy', 'Cancel up to 2 hours before.');
        $token = $res->json('token');
        $this->assertSame(0, Order::count());
        $req(['starts_at' => '2026-12-14 20:00:00'])->assertStatus(429); // one open request per phone

        // The token shows only the guest's own request.
        $this->getJson("/api/reservations/$token")->assertOk()->assertJsonPath('reservation.name', 'Efua');
        $this->getJson('/api/reservations/not-a-token')->assertNotFound();
        $id = Reservation::firstOrFail()->id;
        $this->assertArrayNotHasKey('public_token', $this->getJson('/api/dashboard/reservations?date=2026-12-14', $this->oh())->json('data.0'));

        // Staff must choose a table before confirming.
        $this->postJson("/api/dashboard/reservations/$id/confirm", [], $this->oh())->assertUnprocessable();
        $this->putJson("/api/dashboard/reservations/$id", ['floor_table_id' => $this->t1->id], $this->oh())->assertOk();
        $this->postJson("/api/dashboard/reservations/$id/confirm", [], $this->oh())->assertOk()->assertJsonPath('data.status', 'confirmed');

        $this->postJson("/api/reservations/$token/cancel")->assertOk()->assertJsonPath('reservation.status', 'cancelled');
        $this->postJson("/api/reservations/$token/cancel")->assertStatus(409);
        $this->assertSame('cancelled', Reservation::firstOrFail()->status);

        // A request that a guest makes for a time that staff already filled cannot be confirmed onto the same table.
        $this->book(['starts_at' => '2026-12-14 19:00:00'])->assertCreated();
        $req2 = $this->postJson('/api/stores/a-plus-restaurant/reservations', ['name' => 'Kwame', 'phone' => '0244000333', 'party_size' => 2, 'starts_at' => '2026-12-14 19:30:00'])->assertCreated();
        $rid = Reservation::where('name', 'Kwame')->value('id');
        $this->putJson("/api/dashboard/reservations/$rid", ['floor_table_id' => $this->t1->id], $this->oh())->assertUnprocessable();
    }

    public function test_who_may_use_reservations_and_branch_staff_see_only_their_own(): void
    {
        $this->book()->assertCreated();
        foreach (['kitchen@pastapos.test', 'pickup@pastapos.test', 'stock@pastapos.test', 'accountant@pastapos.test'] as $email) {
            $this->assertSame(403, $this->getJson('/api/dashboard/reservations', $this->as($this->login($email)))->status(), $email);
        }
        $this->getJson('/api/dashboard/reservations?date=2026-12-14', $this->as($this->login('cashier@pastapos.test')))->assertOk()->assertJsonCount(1, 'data');

        $east = $this->postJson('/api/dashboard/branches', ['name' => 'East'], $this->oh())->assertCreated()->json('data.id');
        User::where('email', 'cashier@pastapos.test')->update(['branch_id' => $east]);
        $this->getJson('/api/dashboard/reservations?date=2026-12-14', $this->as($this->login('cashier@pastapos.test')))->assertOk()->assertJsonCount(0, 'data');
        $this->travelBack();
    }
}
