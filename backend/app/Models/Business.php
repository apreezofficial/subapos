<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Business extends Model
{
    protected $fillable = ['name', 'slug', 'type', 'phone', 'city', 'plan', 'plan_key', 'status', 'trial_ends_at', 'period_ends_at', 'suspended_at', 'suspended_reason', 'floor_decor', 'orders_paused', 'opening_hours', 'timezone', 'prep_minutes', 'max_active_orders',
        'spin_enabled', 'reservations_enabled', 'reservation_lead_minutes', 'reservation_max_days', 'reservation_minutes', 'cancellation_policy'];

    protected function casts(): array
    {
        return ['trial_ends_at' => 'datetime', 'period_ends_at' => 'datetime', 'suspended_at' => 'datetime', 'floor_decor' => 'array', 'opening_hours' => 'array', 'orders_paused' => 'boolean', 'reservations_enabled' => 'boolean', 'spin_enabled' => 'boolean'];
    }

    public const STATUSES = ['trial', 'active', 'past_due', 'suspended', 'cancelled'];

    /**
     * New orders are refused while the account is suspended or cancelled, or its trial ran out more than the grace period ago.
     * Existing paid orders, refunds, handover and exports are never affected (PRD SAA-01).
     */
    public function acceptsOrders(): bool
    {
        if (in_array($this->status, ['suspended', 'cancelled'], true)) return false;
        if ($this->status === 'trial' && $this->trial_ends_at && $this->trial_ends_at->copy()->addDays((int) config('subscription.grace_days'))->isPast()) return false;

        return true;
    }

    public const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

    /** Whether the opening hours say we are open right now (always true when no hours are set). Holiday dates override the weekday. */
    public function isOpenNow(?\Carbon\Carbon $at = null): bool
    {
        $hours = $this->opening_hours;
        if (! $hours) return true;
        $now = ($at ?? now())->copy()->setTimezone($this->timezone ?: 'Africa/Accra');
        $windows = array_key_exists($now->toDateString(), $hours['holidays'] ?? []) ? $hours['holidays'][$now->toDateString()] : ($hours[self::DAYS[$now->dayOfWeekIso - 1]] ?? []);
        $t = $now->format('H:i');
        foreach ($windows ?? [] as $w) if ($t >= $w['open'] && $t < $w['close']) return true;

        return false;
    }

    /**
     * Whether customers can order online right now, and if not, why: suspended (subscription), paused (by the restaurant),
     * closed (outside opening hours) or busy (the active-order cap is reached). Staff at the terminal are only held by the subscription.
     *
     * @return array{open: bool, reason: ?string, message: ?string}
     */
    public function orderingState(): array
    {
        if (! $this->acceptsOrders()) return ['open' => false, 'reason' => 'suspended', 'message' => 'This restaurant is not taking orders right now.'];
        if ($this->orders_paused) return ['open' => false, 'reason' => 'paused', 'message' => 'Online ordering is paused for a little while. Please try again soon.'];
        if (! $this->isOpenNow()) return ['open' => false, 'reason' => 'closed', 'message' => 'We are closed right now. Check our opening hours and come back then.'];
        if ($this->max_active_orders && $this->orders()->whereIn('status', ['placed', 'preparing'])->count() >= $this->max_active_orders) {
            return ['open' => false, 'reason' => 'busy', 'message' => 'The kitchen is very busy right now. Please try again in a few minutes.'];
        }

        return ['open' => true, 'reason' => null, 'message' => null];
    }

    public function plan(): ?Plan { return Plan::where('key', $this->plan_key)->first(); }

    public function storefront(): HasOne { return $this->hasOne(Storefront::class); }
    public function branches(): HasMany { return $this->hasMany(Branch::class); }

    /** The branch that orders without a branch of their own (online orders) belong to. Created on first use. */
    public function defaultBranch(): Branch
    {
        return $this->branches()->where('is_default', true)->first()
            ?? $this->branches()->create(['name' => 'Main', 'is_default' => true]);
    }

    public function users(): HasMany { return $this->hasMany(User::class); }
    public function categories(): HasMany { return $this->hasMany(Category::class); }
    public function products(): HasMany { return $this->hasMany(Product::class); }
    public function floorTables(): HasMany { return $this->hasMany(FloorTable::class); }
    public function orders(): HasMany { return $this->hasMany(Order::class); }
    public function customers(): HasMany { return $this->hasMany(Customer::class); }
    public function discountCodes(): HasMany { return $this->hasMany(DiscountCode::class); }
    public function spinPrizes(): HasMany { return $this->hasMany(SpinPrize::class); }
}
