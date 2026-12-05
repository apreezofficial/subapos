<?php

namespace App\Http\Controllers\Dashboard;

use App\Models\FloorTable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class TableController extends DashboardController
{
    public function index(Request $r): JsonResponse
    {
        return response()->json(['data' => $this->business($r)->floorTables()->orderBy('zone')->orderByRaw('CAST(label AS INTEGER)')->orderBy('label')->get()]);
    }

    public function store(Request $r): JsonResponse
    {
        $this->allow($r, ['owner', 'manager']);
        $b = $this->business($r);
        $d = $r->validate([
            'label' => ['required', 'string', 'max:20', Rule::unique('floor_tables')->where('business_id', $b->id)],
            'zone' => 'sometimes|string|max:40',
            'capacity' => 'sometimes|integer|min:1|max:60',
        ]);
        $t = $b->floorTables()->create($d);
        $this->audit($r, 'table.created', $t);

        return response()->json(['data' => $t->fresh()], 201);
    }

    /** Change a table's state. The caller must send the version it saw, so two staff can't both win. */
    public function update(Request $r, FloorTable $table): JsonResponse
    {
        $this->owned($r, $table);
        $d = $r->validate(['state' => ['required', Rule::in(FloorTable::STATES)], 'expected_version' => 'required|integer']);

        return DB::transaction(function () use ($r, $table, $d) {
            $t = FloorTable::whereKey($table->id)->lockForUpdate()->first();
            if ($t->version !== (int) $d['expected_version']) {
                return response()->json(['message' => 'Someone else just changed this table.', 'data' => $t], 409);
            }
            $from = $t->state;
            $t->update(['state' => $d['state'], 'version' => $t->version + 1]);
            $this->audit($r, 'table.state', $t, ['from' => $from, 'to' => $d['state']]);

            return response()->json(['data' => $t->fresh()]);
        });
    }

    public function destroy(Request $r, FloorTable $table): JsonResponse
    {
        $this->allow($r, ['owner', 'manager']);
        $this->owned($r, $table)->delete();

        return response()->json(['ok' => true]);
    }
}
