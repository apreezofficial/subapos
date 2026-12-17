<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

/** A turned-off account is refused on every request, even with a token that was issued before it was turned off. */
class EnsureAccountActive
{
    public function handle(Request $request, Closure $next)
    {
        $user = $request->user();
        if ($user && ! $user->is_active) {
            $user->currentAccessToken()?->delete();
            abort(401, 'This account has been turned off.');
        }

        return $next($request);
    }
}
