<?php

namespace App\Http\Controllers\Dashboard;

use App\Models\Branch;
use App\Models\StaffInvitation;
use App\Models\User;
use App\Support\Roles;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Staff of the business: who they are, what they may do and where. Owners and managers run this screen; managers cannot
 * touch other managers or the owner. Any change to a person's access signs them out everywhere so it takes effect at once.
 */
class StaffController extends DashboardController
{
    public function index(Request $r): JsonResponse
    {
        $this->allowWide($r, Roles::MANAGERS);
        $b = $this->business($r);

        return response()->json([
            'staff' => $b->users()->orderBy('id')->get(['id', 'name', 'email', 'phone', 'role', 'branch_id', 'is_active', 'created_at']),
            'invitations' => StaffInvitation::where('business_id', $b->id)->pending()->latest('id')->get(['id', 'name', 'email', 'role', 'branch_id', 'expires_at', 'created_at']),
            'branches' => $b->branches()->orderByDesc('is_default')->orderBy('name')->get(['id', 'name', 'address', 'is_default', 'is_active']),
            'roles' => collect(Roles::INVITABLE)->map(fn ($k) => ['key' => $k, 'label' => Roles::LABELS[$k]])->values(),
        ]);
    }

    /** Creates an invitation and returns its link once. The person picks their own password when they accept. */
    public function invite(Request $r): JsonResponse
    {
        $this->allowWide($r, Roles::MANAGERS);
        $b = $this->business($r);
        $d = $r->validate([
            'name' => 'nullable|string|max:120',
            'email' => ['required', 'email', 'max:190', Rule::unique('users', 'email')],
            'role' => ['required', Rule::in(Roles::INVITABLE)],
            'branch_id' => ['nullable', Rule::exists('branches', 'id')->where('business_id', $b->id)],
        ]);
        $this->mayGrant($r, $d['role']);

        // A newer invitation to the same address replaces the old one.
        StaffInvitation::where('business_id', $b->id)->where('email', $d['email'])->pending()->update(['revoked_at' => now()]);
        [$inv, $token] = StaffInvitation::issue([
            'business_id' => $b->id, 'branch_id' => $d['branch_id'] ?? null, 'invited_by' => $r->user()->id,
            'name' => $d['name'] ?? null, 'email' => strtolower($d['email']), 'role' => $d['role'],
        ]);
        $this->audit($r, 'staff.invited', null, ['email' => $inv->email, 'role' => $inv->role, 'branch_id' => $inv->branch_id]);

        return response()->json([
            'invitation' => $inv->only(['id', 'name', 'email', 'role', 'branch_id', 'expires_at']),
            'link' => rtrim((string) env('FRONTEND_URL', config('app.url')), '/').'/invite/'.$token, // shown once; only a hash is stored
        ], 201);
    }

    public function revokeInvitation(Request $r, StaffInvitation $invitation): JsonResponse
    {
        $this->allowWide($r, Roles::MANAGERS);
        abort_unless($invitation->business_id === $this->business($r)->id, 404);
        $invitation->update(['revoked_at' => now()]);
        $this->audit($r, 'staff.invite_revoked', null, ['email' => $invitation->email]);

        return response()->json(['ok' => true]);
    }

    public function update(Request $r, User $user): JsonResponse
    {
        $this->allowWide($r, Roles::MANAGERS);
        $b = $this->business($r);
        $this->target($r, $user);
        $d = $r->validate([
            'name' => 'sometimes|string|max:120',
            'phone' => 'sometimes|nullable|string|max:30',
            'role' => ['sometimes', Rule::in(Roles::INVITABLE)],
            'branch_id' => ['sometimes', 'nullable', Rule::exists('branches', 'id')->where('business_id', $b->id)],
            'is_active' => 'sometimes|boolean',
        ]);
        if (array_key_exists('role', $d)) $this->mayGrant($r, $d['role']);

        $before = $user->only(['role', 'branch_id', 'is_active']);
        $user->update($d);
        $access = array_intersect_key($d, array_flip(['role', 'branch_id', 'is_active']));
        $changed = array_filter($access, fn ($v, $k) => $before[$k] != $v, ARRAY_FILTER_USE_BOTH);
        if ($changed) $user->tokens()->delete(); // access changed: every signed-in device must sign in again
        $this->audit($r, 'staff.updated', $user, ['from' => array_intersect_key($before, $changed), 'to' => $changed]);

        return response()->json(['user' => $user->fresh()->only(['id', 'name', 'email', 'phone', 'role', 'branch_id', 'is_active'])]);
    }

    public function resetPassword(Request $r, User $user): JsonResponse
    {
        $this->allowWide($r, Roles::MANAGERS);
        $this->target($r, $user);
        $d = $r->validate(['password' => 'required|string|min:8|max:100']);
        $user->update(['password' => $d['password']]);
        $user->tokens()->delete();
        $this->audit($r, 'staff.password_reset', $user);

        return response()->json(['ok' => true]);
    }

    /** The person must belong to this business, must not be the owner or the actor, and a manager may not manage a manager. */
    private function target(Request $r, User $user): void
    {
        abort_unless($user->business_id === $this->business($r)->id, 404);
        abort_if($user->id === $r->user()->id, 403, 'You cannot change your own access.');
        abort_if($user->role === Roles::OWNER, 403, 'The owner account cannot be changed here.');
        abort_if($user->role === Roles::MANAGER && $r->user()->role !== Roles::OWNER, 403, 'Only the owner can change a manager.');
    }

    private function mayGrant(Request $r, string $role): void
    {
        abort_if($role === Roles::MANAGER && $r->user()->role !== Roles::OWNER, 403, 'Only the owner can make someone a manager.');
    }
}
