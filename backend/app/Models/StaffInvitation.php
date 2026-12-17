<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

/** An invitation to join a business. The secret link is shown once; only its hash is kept. It expires and works once. */
class StaffInvitation extends Model
{
    protected $fillable = ['business_id', 'branch_id', 'invited_by', 'name', 'email', 'role', 'token_hash', 'expires_at', 'accepted_at', 'revoked_at'];
    protected $hidden = ['token_hash'];

    protected function casts(): array
    {
        return ['expires_at' => 'datetime', 'accepted_at' => 'datetime', 'revoked_at' => 'datetime'];
    }

    public function business(): BelongsTo { return $this->belongsTo(Business::class); }
    public function branch(): BelongsTo { return $this->belongsTo(Branch::class); }

    public static function hash(string $token): string { return hash('sha256', $token); }

    /** @return array{0: self, 1: string} the invitation and its one-time plain token */
    public static function issue(array $attrs): array
    {
        $token = Str::random(48);
        $inv = self::create($attrs + ['token_hash' => self::hash($token), 'expires_at' => now()->addDays((int) config('staff.invite_days', 7))]);

        return [$inv, $token];
    }

    public static function findByToken(string $token): ?self
    {
        return self::where('token_hash', self::hash($token))->first();
    }

    public function isPending(): bool
    {
        return ! $this->accepted_at && ! $this->revoked_at && $this->expires_at->isFuture();
    }

    public function scopePending($q)
    {
        return $q->whereNull('accepted_at')->whereNull('revoked_at')->where('expires_at', '>', now());
    }
}
