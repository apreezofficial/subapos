<?php

namespace App\Http\Controllers\Public;

use App\Http\Controllers\Controller;
use App\Models\StaffInvitation;
use App\Models\User;
use App\Support\Roles;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** The page an invited person opens from their link: see who invited them, then choose a password. Works once, until it expires. */
class InvitationController extends Controller
{
    public function show(string $token): JsonResponse
    {
        $inv = $this->find($token);

        return response()->json(['invitation' => [
            'name' => $inv->name, 'email' => $inv->email, 'role' => $inv->role, 'role_label' => Roles::LABELS[$inv->role] ?? $inv->role,
            'business' => $inv->business->name, 'branch' => $inv->branch?->name, 'expires_at' => $inv->expires_at,
        ]]);
    }

    public function accept(Request $r, string $token): JsonResponse
    {
        $inv = $this->find($token);
        $d = $r->validate(['name' => 'required|string|max:120', 'password' => 'required|string|min:8|max:100', 'phone' => 'nullable|string|max:30']);
        abort_if(User::where('email', $inv->email)->exists(), 409, 'That email already has an account. Sign in instead.');

        $user = DB::transaction(function () use ($inv, $d) {
            // The row is claimed first, so a second tap or a replayed request cannot create a second account.
            abort_unless(StaffInvitation::whereKey($inv->id)->whereNull('accepted_at')->update(['accepted_at' => now()]) === 1, 410, 'This invitation was already used.');

            return User::create([
                'name' => $d['name'], 'email' => $inv->email, 'password' => $d['password'], 'phone' => $d['phone'] ?? null,
                'business_id' => $inv->business_id, 'branch_id' => $inv->branch_id, 'role' => $inv->role,
            ]);
        });
        \App\Models\AuditLog::create(['business_id' => $inv->business_id, 'user_id' => $user->id, 'action' => 'staff.joined', 'meta' => ['role' => $inv->role]]);

        return response()->json(['token' => $user->createToken('web')->plainTextToken, 'user' => $user, 'business' => $user->business->load('storefront')], 201);
    }

    private function find(string $token): StaffInvitation
    {
        $inv = StaffInvitation::findByToken($token);
        abort_unless($inv, 404, 'This invitation link is not valid.');
        abort_if($inv->accepted_at, 410, 'This invitation was already used.');
        abort_if($inv->revoked_at, 410, 'This invitation was cancelled.');
        abort_if($inv->expires_at->isPast(), 410, 'This invitation has expired. Ask for a new one.');

        return $inv;
    }
}
