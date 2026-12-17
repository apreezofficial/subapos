<?php

namespace App\Http\Controllers\Dashboard;

use App\Support\Roles;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StatsController extends DashboardController
{
    /** Today's headline numbers for the dashboard. */
    public function today(Request $r): JsonResponse
    {
        $this->allow($r, Roles::FINANCE);
        $orders = $this->branchScoped($this->business($r)->orders()->whereDate('created_at', today())->where('status', '!=', 'cancelled'), $r);

        return response()->json([
            'orders' => (clone $orders)->count(),
            'sales' => (float) (clone $orders)->sum('total'),
            'active' => $this->branchScoped($this->business($r)->orders()->whereIn('status', ['placed', 'preparing', 'ready']), $r)->count(),
        ]);
    }
}
