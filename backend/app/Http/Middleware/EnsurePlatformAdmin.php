<?php

namespace App\Http\Middleware;

use App\Support\Roles;
use Closure;
use Illuminate\Http\Request;

/** Only the platform administrator (no business, role "platform") may use /api/platform. */
class EnsurePlatformAdmin
{
    public function handle(Request $request, Closure $next)
    {
        $u = $request->user();
        abort_unless($u && $u->role === Roles::PLATFORM && $u->business_id === null && $u->is_active, 403, 'Platform administrators only.');

        return $next($request);
    }
}
