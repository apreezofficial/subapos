<?php

namespace Database\Seeders;

use App\Models\Business;
use App\Models\Customer;
use App\Models\User;
use Illuminate\Database\Seeder;

/** Local demo data that mirrors the Next.js demo store (A Plus Restaurant). Dev only: password is "password". */
class DemoSeeder extends Seeder
{
    /** A real EAN-13: 12 digits plus the check digit, so printed codes actually scan. */
    private static function ean13(string $base12): string
    {
        $sum = 0;
        foreach (str_split($base12) as $i => $d) $sum += (int) $d * ($i % 2 ? 3 : 1);

        return $base12.((10 - $sum % 10) % 10);
    }

    public function run(): void
    {
        $img = fn (string $id) => "https://images.unsplash.com/$id?auto=format&fit=crop&w=600&q=70";

        $b = Business::updateOrCreate(['slug' => 'a-plus-restaurant'], [
            'name' => 'A Plus Restaurant', 'type' => 'restaurant', 'phone' => '0545514179', 'city' => 'Accra', 'plan' => 'yearly',
        ]);
        $b->storefront()->updateOrCreate([], [
            'header_image_url' => $img('photo-1555939594-58d7cb561ad1'), 'primary_color' => '#0c513f', 'heading_font' => 'sans',
        ]);

        $b->defaultBranch();
        $b->update(['plan_key' => 'enterprise', 'status' => 'active']);

        // Platform administrator for local testing (belongs to no business).
        User::updateOrCreate(['email' => 'admin@pastapos.test'], ['name' => 'Platform Admin', 'password' => 'password', 'business_id' => null, 'role' => 'platform']);

        User::updateOrCreate(['email' => 'demo@pastapos.test'], [
            'name' => 'Demo Owner', 'password' => 'password', 'business_id' => $b->id, 'role' => 'owner', 'pin_hash' => \Illuminate\Support\Facades\Hash::make('1234'), // demo manager PIN, dev only
        ]);

        // Demo staff for local testing, password "password". The cashier has no manager rights and must ask for the manager PIN.
        foreach ([['cashier@pastapos.test', 'Demo Cashier', 'cashier'], ['kitchen@pastapos.test', 'Demo Kitchen', 'kitchen'], ['pickup@pastapos.test', 'Demo Pickup', 'pickup'], ['stock@pastapos.test', 'Demo Stock Officer', 'stock'], ['accountant@pastapos.test', 'Demo Accountant', 'accountant']] as [$email, $name, $role]) {
            User::updateOrCreate(['email' => $email], ['name' => $name, 'password' => 'password', 'business_id' => $b->id, 'role' => $role]);
        }

        $cats = collect(['Chicken', 'Noodles', 'Rice', 'Local'])->mapWithKeys(
            fn ($name, $i) => [$name => $b->categories()->updateOrCreate(['name' => $name], ['sort_order' => $i])->id]
        );

        $menu = [
            ['1/4 Fried Chicken', 80, 'Chicken', 'photo-1626645738196-c2a7c87a8f58', 'Crispy fried quarter chicken with pepper sauce.'],
            ['1/4 Grilled Chicken', 82, 'Chicken', 'photo-1598103442097-8b74394b95c6', 'Charcoal grilled quarter chicken.'],
            ['Assorted Meat Noodles', 160, 'Noodles', 'photo-1569718212165-3a8278d5f624', 'Noodles with beef, chicken and sausage.'],
            ['Assorted Meat Jollof', 120, 'Rice', 'photo-1604329760661-e71dc83f8f26', 'Smoky jollof with assorted meat.'],
            ['Banku', 40, 'Local', 'photo-1606850780554-b55ea4dd0b70', 'Banku with hot pepper and tilapia.'],
            ['Beef Waakye', 70, 'Rice', 'photo-1547592180-85f173990554', 'Waakye with beef, egg and gari.'],
            ['Beef & Green Pepper Noodles', 110, 'Noodles', 'photo-1582878826629-29b7ad1cdc43', 'Stir-fried noodles with beef strips.'],
            ['Beef & Green Pepper Sauce', 95, 'Local', 'photo-1544025162-d76694265947', 'Beef in green pepper sauce.'],
            ['Beef Stew', 60, 'Local', 'photo-1547592166-23ac45744acd', 'Rich tomato beef stew.'],
        ];
        foreach ($menu as $i => [$name, $price, $cat, $photo, $desc]) {
            $b->products()->updateOrCreate(['name' => $name], [
                'price' => $price, 'category_id' => $cats[$cat], 'image_url' => $img($photo), 'description' => $desc, 'sort_order' => $i,
                'barcode' => self::ean13('6001000000'.str_pad((string) ($i + 1), 2, '0', STR_PAD_LEFT)), 'station' => ['Chicken' => 'grill', 'Noodles' => 'wok'][$cat] ?? 'pots',
            ]);
        }
        foreach ([['Pepper', 3], ['Fried Egg', 5], ['Extra Rice', 15], ['Plantain', 10]] as $i => [$name, $price]) {
            $b->products()->updateOrCreate(['name' => $name], ['price' => $price, 'is_extra' => true, 'sort_order' => 100 + $i]);
        }

        foreach (range(1, 8) as $n) {
            $b->floorTables()->updateOrCreate(['label' => (string) $n], ['zone' => $n <= 5 ? 'Indoor' : 'Patio', 'capacity' => $n <= 2 ? 2 : 4]);
        }

        $b->discountCodes()->updateOrCreate(['code' => 'WELCOME'], ['percent' => 10]);

        if ($b->spinPrizes()->doesntExist()) {
            $b->spinPrizes()->createMany([
                ['label' => 'TRY AGAIN', 'kind' => 'none', 'weight' => 4],
                ['label' => '10% OFF', 'kind' => 'percent', 'value' => 10, 'weight' => 2],
                ['label' => 'FREE ITEM', 'kind' => 'free_item', 'weight' => 1],
                ['label' => 'GH₵ 5', 'kind' => 'amount', 'value' => 5, 'weight' => 2],
            ]);
        }

        Customer::updateOrCreate(['business_id' => $b->id, 'phone' => '0240000000'], ['name' => 'Ama Demo', 'points' => 240]);
    }
}
