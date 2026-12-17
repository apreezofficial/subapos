<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Business extends Model
{
    protected $fillable = ['name', 'slug', 'type', 'phone', 'city', 'plan', 'trial_ends_at', 'floor_decor'];

    protected function casts(): array
    {
        return ['trial_ends_at' => 'datetime', 'floor_decor' => 'array'];
    }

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
