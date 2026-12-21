<?php

namespace Database\Seeders;

use App\Models\Business;
use App\Models\Customer;
use App\Models\User;
use Illuminate\Database\Seeder;

/** Local demo data that mirrors the Next.js demo store (A Plus Restaurant). Dev only: password is "password". */
class DemoSeeder extends Seeder
{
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

        // The same starter menu a new business can choose at sign-up.
        \App\Support\SampleMenu::install($b);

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
