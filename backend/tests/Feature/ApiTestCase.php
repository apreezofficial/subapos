<?php

namespace Tests\Feature;

use App\Models\Product;
use Database\Seeders\DemoSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

abstract class ApiTestCase extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DemoSeeder::class);

        // Test-only fixtures: fixed names, prices and stations, so tests do not depend on the starter menu.
        $biz = \App\Models\Business::where('slug', 'a-plus-restaurant')->firstOrFail();
        $fixtures = [
            ['1/4 Fried Chicken', 80, 'grill'], ['1/4 Grilled Chicken', 82, 'grill'], ['Assorted Meat Noodles', 160, 'wok'], ['Assorted Meat Jollof', 120, 'pots'],
            ['Banku', 40, 'pots'], ['Beef Waakye', 70, 'pots'], ['Beef & Green Pepper Noodles', 110, 'wok'], ['Beef & Green Pepper Sauce', 95, 'pots'], ['Beef Stew', 60, 'pots'],
        ];
        foreach ($fixtures as $i => [$name, $price, $station]) {
            $biz->products()->updateOrCreate(['name' => $name], ['price' => $price, 'station' => $station, 'is_extra' => false, 'sort_order' => 200 + $i, 'barcode' => \App\Support\SampleMenu::ean13('600900000'.str_pad((string) ($i + 1), 3, '0', STR_PAD_LEFT))]);
        }
        foreach ([['Pepper', 3], ['Fried Egg', 5], ['Extra Rice', 15], ['Plantain', 10]] as $i => [$name, $price]) {
            $biz->products()->updateOrCreate(['name' => $name], ['price' => $price, 'is_extra' => true, 'sort_order' => 300 + $i]);
        }
    }

    /** Bearer headers for a user. Resets the cached guard so switching users inside one test really switches. */
    protected function login(string $email, string $password = 'password'): array
    {
        $token = $this->postJson('/api/auth/login', ['email' => $email, 'password' => $password])->json('token');
        $this->app['auth']->forgetGuards();
        return ['Authorization' => "Bearer $token"];
    }

    protected function owner(): array
    {
        return $this->login('demo@pastapos.test');
    }

    protected function product(string $name): Product
    {
        return Product::where('name', $name)->firstOrFail();
    }

    /** @param list<array{product_id:int, quantity:int}> $items */
    protected function intent(array $items, array $extra = [], array $headers = []): TestResponse
    {
        return $this->postJson('/api/stores/a-plus-restaurant/checkouts', ['customer_name' => 'Ama', 'customer_phone' => '0240000000', 'items' => $items] + $extra, $headers);
    }

    protected function items(string $name, int $qty = 1): array
    {
        return [['product_id' => $this->product($name)->id, 'quantity' => $qty]];
    }

    protected function startPay(string $publicId, string $method = 'momo'): TestResponse
    {
        return $this->postJson("/api/checkouts/$publicId/payments", ['method' => $method]);
    }

    protected function gateway(string $txn, string $action): TestResponse
    {
        return $this->postJson("/api/sandbox/gateway/$txn", ['action' => $action]);
    }

    /** Creates an intent, starts a payment and returns [publicId, txnId]. */
    protected function checkout(array $items, array $extra = []): array
    {
        $id = $this->intent($items, $extra)->assertSuccessful()->json('intent.public_id');
        $txn = $this->startPay($id)->assertCreated()->json('attempt.txn_id');
        return [$id, $txn];
    }

    /** Full happy path: intent, payment, provider approval. Returns the public id. */
    protected function paid(array $items, array $extra = []): string
    {
        [$id, $txn] = $this->checkout($items, $extra);
        $this->gateway($txn, 'approve')->assertOk();
        return $id;
    }
}
