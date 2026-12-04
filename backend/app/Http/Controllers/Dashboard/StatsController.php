<?php

namespace App\Http\Controllers\Dashboard;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StatsController extends DashboardController
{
    /** Today's headline numbers for the dashboard. */
    public function today(Request $r): JsonResponse
    {
        $this->allow($r, ['owner', 'manager']);
        $orders = $this->business($r)->orders()->whereDate('created_at', today())->where('status', '!=', 'cancelled');

        return response()->json([
            'orders' => (clone $orders)->count(),
            'sales' => (float) (clone $orders)->sum('total'),
            'active' => $this->business($r)->orders()->whereIn('status', ['placed', 'preparing', 'ready'])->count(),
        ]);
    }
}
