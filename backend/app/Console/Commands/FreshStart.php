<?php

namespace App\Console\Commands;

use App\Models\Business;
use App\Models\User;
use App\Support\Roles;
use App\Support\SampleMenu;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Hash;

/**
 * Wipes ALL data and sets up a clean starting point, for a fresh start or a presentation. The SQLite file is copied to
 * storage/backups first. It refuses to run without --force, because it deletes every restaurant, order and account.
 */
class FreshStart extends Command
{
    protected $signature = 'pastapos:fresh {--force : Really wipe everything} {--admin-email= : The platform administrator} {--admin-password= : At least 12 characters}
        {--demo : Also create a demo restaurant with one staff account per role} {--demo-password= : Password for the demo accounts (at least 8)} {--demo-domain=demo.pastapos.com}';
    protected $description = 'Back up, wipe every table and start clean (platform admin, optionally a demo restaurant).';

    public function handle(): int
    {
        if (! $this->option('force')) {
            $this->error('This deletes every restaurant, order and account. Run again with --force if you are sure.');

            return self::FAILURE;
        }
        $email = strtolower((string) $this->option('admin-email'));
        $pw = (string) $this->option('admin-password');
        if (! filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($pw) < 12) {
            $this->error('Give --admin-email and a --admin-password of at least 12 characters.');

            return self::FAILURE;
        }
        $demoPw = (string) ($this->option('demo-password') ?: '');
        if ($this->option('demo') && strlen($demoPw) < 8) {
            $this->error('With --demo, give a --demo-password of at least 8 characters.');

            return self::FAILURE;
        }

        $db = config('database.connections.'.config('database.default').'.database');
        if (is_string($db) && $db !== ':memory:' && is_file($db)) {
            @mkdir(storage_path('backups'), 0775, true);
            $copy = storage_path('backups/before-fresh-'.date('Y-m-d_His').'.sqlite');
            copy($db, $copy);
            $this->info("Backup saved: $copy");
        }

        Artisan::call('migrate:fresh', ['--force' => true]);
        $this->info('Database wiped and rebuilt.');

        User::create(['name' => 'Platform Admin', 'email' => $email, 'password' => $pw, 'business_id' => null, 'role' => Roles::PLATFORM]);
        $this->info("Platform administrator: $email (turn on two-step sign-in at first sign-in).");

        if ($this->option('demo')) $this->demo((string) $this->option('demo-domain'), $demoPw);

        return self::SUCCESS;
    }

    private function demo(string $domain, string $pw): void
    {
        $b = Business::create(['name' => 'Demo Kitchen', 'slug' => 'demo-kitchen', 'type' => 'restaurant', 'city' => 'Accra', 'plan' => 'monthly', 'plan_key' => 'enterprise', 'status' => 'active']);
        $b->storefront()->create(['primary_color' => '#0c513f']);
        $b->defaultBranch();
        $b->spinPrizes()->createMany([
            ['label' => 'TRY AGAIN', 'kind' => 'none', 'weight' => 4], ['label' => '10% OFF', 'kind' => 'percent', 'value' => 10, 'weight' => 2],
            ['label' => 'FREE ITEM', 'kind' => 'free_item', 'weight' => 1], ['label' => 'GH₵ 5', 'kind' => 'amount', 'value' => 5, 'weight' => 2],
        ]);
        SampleMenu::install($b);
        foreach (range(1, 8) as $n) $b->floorTables()->create(['label' => (string) $n, 'zone' => $n <= 5 ? 'Indoor' : 'Patio', 'capacity' => $n <= 2 ? 2 : 4]);
        $b->discountCodes()->create(['code' => 'WELCOME', 'percent' => 10]);

        $this->line('');
        $this->info("Demo restaurant: Demo Kitchen (/s/demo-kitchen). Password for all: the one you gave. Manager PIN: 1234 (change it in Settings).");
        foreach ([['owner', 'Demo Owner'], ['manager', 'Demo Manager'], ['cashier', 'Demo Cashier'], ['waiter', 'Demo Waiter'], ['kitchen', 'Demo Kitchen Staff'], ['pickup', 'Demo Pickup'], ['stock', 'Demo Stock Officer'], ['accountant', 'Demo Accountant']] as [$role, $name]) {
            $u = User::create(['name' => $name, 'email' => "$role@$domain", 'password' => $pw, 'business_id' => $b->id, 'role' => $role, 'pin_hash' => in_array($role, ['owner', 'manager'], true) ? Hash::make('1234') : null]);
            $this->line("  {$u->role}: {$u->email}");
        }
    }
}
