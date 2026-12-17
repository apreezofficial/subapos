<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Support\Roles;
use Illuminate\Console\Command;

class PlatformAdmin extends Command
{
    protected $signature = 'platform:admin {email} {--name=Platform Admin} {--password=}';
    protected $description = 'Create or reset a platform administrator (belongs to no business).';

    public function handle(): int
    {
        $password = $this->option('password') ?: $this->secret('Password (at least 12 characters)');
        if (strlen((string) $password) < 12) {
            $this->error('The password needs at least 12 characters.');

            return self::FAILURE;
        }
        $u = User::updateOrCreate(['email' => strtolower($this->argument('email'))], ['name' => $this->option('name'), 'password' => $password, 'business_id' => null, 'role' => Roles::PLATFORM, 'is_active' => true]);
        $u->tokens()->delete();
        $this->info("Platform administrator ready: {$u->email}");

        return self::SUCCESS;
    }
}
