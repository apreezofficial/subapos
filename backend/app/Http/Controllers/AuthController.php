<?php

namespace App\Http\Controllers;

use App\Models\Business;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    /** Creates the business, its owner, a default storefront and the starter Spin-It prizes. */
    public function register(Request $r): JsonResponse
    {
        $d = $r->validate([
            'name' => 'required|string|max:120',
            'email' => 'required|email|unique:users,email',
            'password' => 'required|string|min:8',
            'business_name' => 'required|string|max:120',
            'business_type' => 'sometimes|in:restaurant,cafe,retail',
            'phone' => 'nullable|string|max:30',
            'city' => 'nullable|string|max:80',
            'pin' => 'nullable|string|digits_between:4,8',
            'sample_menu' => 'sometimes|boolean',
        ]);

        [$user, $business] = DB::transaction(function () use ($d) {
            $business = Business::create([
                'name' => $d['business_name'],
                'slug' => $this->uniqueSlug($d['business_name']),
                'type' => $d['business_type'] ?? 'restaurant',
                'phone' => $d['phone'] ?? null,
                'city' => $d['city'] ?? null,
                'trial_ends_at' => now()->addDays(14),
            ]);
            $business->storefront()->create([]);
            $business->defaultBranch();
            if ($d['sample_menu'] ?? false) \App\Support\SampleMenu::install($business);
            $business->spinPrizes()->createMany([
                ['label' => 'TRY AGAIN', 'kind' => 'none', 'weight' => 4],
                ['label' => '10% OFF', 'kind' => 'percent', 'value' => 10, 'weight' => 2],
                ['label' => 'FREE ITEM', 'kind' => 'free_item', 'weight' => 1],
                ['label' => 'GH₵ 5', 'kind' => 'amount', 'value' => 5, 'weight' => 2],
            ]);
            $user = User::create([
                'name' => $d['name'], 'email' => $d['email'], 'password' => $d['password'],
                'business_id' => $business->id, 'role' => 'owner', 'phone' => $d['phone'] ?? null,
                'pin_hash' => isset($d['pin']) ? \Illuminate\Support\Facades\Hash::make($d['pin']) : null,
            ]);
            return [$user, $business];
        });

        return response()->json([
            'token' => $user->createToken('web')->plainTextToken,
            'user' => $user,
            'business' => $business->load('storefront'),
        ], 201);
    }

    public function login(Request $r): JsonResponse
    {
        $d = $r->validate(['email' => 'required|email', 'password' => 'required|string']);
        $user = User::where('email', $d['email'])->first();
        if (! $user || ! Hash::check($d['password'], $user->password)) {
            throw ValidationException::withMessages(['email' => 'These credentials do not match our records.']);
        }
        if (! $user->is_active) {
            throw ValidationException::withMessages(['email' => 'This account has been turned off. Ask the owner of the business.']);
        }
        if ($user->mfa_enabled) {
            return response()->json(['mfa_required' => true, 'challenge' => MfaController::challengeFor($user)]);
        }
        return response()->json([
            'token' => $user->createToken('web')->plainTextToken,
            'user' => $user,
            'business' => $user->business?->load('storefront'),
        ]);
    }

    public function logout(Request $r): JsonResponse
    {
        $r->user()->currentAccessToken()->delete();
        return response()->json(['ok' => true]);
    }

    public function me(Request $r): JsonResponse
    {
        return response()->json(['user' => $r->user(), 'business' => $r->user()->business?->load('storefront')]);
    }

    private function uniqueSlug(string $name): string
    {
        $base = Str::slug($name) ?: 'store';
        $slug = $base;
        for ($i = 2; Business::where('slug', $slug)->exists(); $i++) $slug = "$base-$i";
        return $slug;
    }
}
