<?php

namespace App\Http\Controllers\Dashboard;

use App\Models\User;
use App\Support\Roles;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class ApprovalController extends DashboardController
{
    public const TTL_SECONDS = 120;

    /**
     * A cashier or waiter asks a manager to approve something (a big discount, a refund, closing the shift) by entering the
     * manager's PIN on their device. On success they get a short-lived, single-use token to send as X-Approval-Token.
     */
    public function store(Request $r): JsonResponse
    {
        $this->allow($r, Roles::FLOOR);
        $d = $r->validate(['pin' => 'required|string|digits_between:4,8']);
        $b = $this->business($r);

        $approver = User::where('business_id', $b->id)->whereIn('role', ['owner', 'manager'])->whereNotNull('pin_hash')->get()
            ->first(fn (User $u) => Hash::check($d['pin'], $u->pin_hash));

        if (! $approver) {
            $this->audit($r, 'approval.denied');
            return response()->json(['message' => 'That PIN is not correct.', 'code' => 'NEEDS_APPROVAL'], 403);
        }

        $nonce = (string) Str::uuid();
        Cache::put("approval:$nonce", true, self::TTL_SECONDS);
        $this->audit($r, 'approval.granted', null, ['approver_id' => $approver->id]);

        return response()->json([
            'approved' => true, 'expires_in' => self::TTL_SECONDS,
            'approver' => ['name' => $approver->name, 'role' => $approver->role],
            'token' => Crypt::encryptString(json_encode(['b' => $b->id, 'n' => $nonce, 'exp' => now()->timestamp + self::TTL_SECONDS])),
        ]);
    }

    /** Owners and managers set the PIN they approve with (4 to 8 digits). It is stored hashed. */
    public function setPin(Request $r): JsonResponse
    {
        $this->allow($r, ['owner', 'manager']);
        $d = $r->validate(['pin' => 'required|string|digits_between:4,8']);
        $r->user()->update(['pin_hash' => Hash::make($d['pin'])]);
        $this->audit($r, 'approval.pin_set');

        return response()->json(['ok' => true]);
    }
}
