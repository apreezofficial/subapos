<?php

namespace App\Http\Controllers\Dashboard;

use App\Models\Branch;
use App\Support\Roles;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class BranchController extends DashboardController
{
    public function index(Request $r): JsonResponse
    {
        $this->allowWide($r, Roles::MANAGERS);

        return response()->json(['data' => $this->business($r)->branches()->orderByDesc('is_default')->orderBy('name')->get()]);
    }

    public function store(Request $r): JsonResponse
    {
        $this->allowWide($r, Roles::MANAGERS);
        $b = $this->business($r);
        $max = $b->plan()?->max_branches;
        abort_if($max !== null && $b->branches()->where('is_active', true)->count() >= $max, 403, "Your plan allows {$max} branch(es). Ask to upgrade to add more.");
        $d = $r->validate(['name' => ['required', 'string', 'max:80', Rule::unique('branches', 'name')->where('business_id', $b->id)], 'address' => 'nullable|string|max:190']);
        $branch = $b->branches()->create($d);
        $this->audit($r, 'branch.created', $branch, $d);

        return response()->json(['data' => $branch], 201);
    }

    public function update(Request $r, Branch $branch): JsonResponse
    {
        $this->allowWide($r, Roles::MANAGERS);
        abort_unless($branch->business_id === $this->business($r)->id, 404);
        $d = $r->validate([
            'name' => ['sometimes', 'string', 'max:80', Rule::unique('branches', 'name')->where('business_id', $branch->business_id)->ignore($branch->id)],
            'address' => 'sometimes|nullable|string|max:190', 'is_active' => 'sometimes|boolean',
        ]);
        abort_if(($d['is_active'] ?? true) === false && $branch->is_default, 422, 'The main branch cannot be switched off.');
        $branch->update($d);
        $this->audit($r, 'branch.updated', $branch, $d);

        return response()->json(['data' => $branch->fresh()]);
    }
}
