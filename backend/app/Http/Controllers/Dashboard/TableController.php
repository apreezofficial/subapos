<?php

namespace App\Http\Controllers\Dashboard;

use App\Models\FloorTable;
use App\Support\Roles;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class TableController extends DashboardController
{
    public function index(Request $r): JsonResponse
    {
        $this->allow($r, Roles::FLOOR);
        return response()->json(['data' => $this->business($r)->floorTables()->orderBy('zone')->orderByRaw('CAST(label AS INTEGER)')->orderBy('label')->get()]);
    }

    public function store(Request $r): JsonResponse
    {
        $this->allowWide($r, ['owner', 'manager']);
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
        $this->allowWide($r, ['owner', 'manager']);
        $this->owned($r, $table)->delete();

        return response()->json(['ok' => true]);
    }

    public const CANVAS = ['width' => 1000, 'height' => 640];
    public const DECOR_KINDS = ['bar', 'kitchen', 'entrance', 'restroom', 'wall', 'plant', 'label'];

    /** The whole floor plan in one read: tables with their position and shape, plus the drawn areas. */
    public function plan(Request $r): JsonResponse
    {
        $b = $this->business($r);

        return response()->json(['canvas' => self::CANVAS, 'tables' => $this->index($r)->getData(true)['data'], 'decor' => $b->floor_decor ?? []]);
    }

    /**
     * Save a drawn floor plan atomically. Tables with an id are updated, ones without are created, and tables left out are
     * removed (never one that is occupied or reserved, so a live order's table cannot vanish under it). State and version
     * are untouched here: they belong to the live floor.
     */
    public function savePlan(Request $r): JsonResponse
    {
        $this->allowWide($r, ['owner', 'manager']);
        $b = $this->business($r);
        $d = $r->validate([
            'tables' => 'present|array|max:200',
            'tables.*.id' => 'nullable|integer',
            'tables.*.label' => 'required|string|max:20|distinct',
            'tables.*.zone' => 'required|string|max:40',
            'tables.*.capacity' => 'required|integer|min:1|max:60',
            'tables.*.x' => 'required|integer|min:0|max:'.self::CANVAS['width'],
            'tables.*.y' => 'required|integer|min:0|max:'.self::CANVAS['height'],
            'tables.*.w' => 'required|integer|min:30|max:400',
            'tables.*.h' => 'required|integer|min:30|max:400',
            'tables.*.shape' => ['required', Rule::in(['square', 'round', 'wide'])],
            'decor' => 'present|array|max:100',
            'decor.*.id' => 'required|string|max:40',
            'decor.*.kind' => ['required', Rule::in(self::DECOR_KINDS)],
            'decor.*.label' => 'nullable|string|max:40',
            'decor.*.x' => 'required|integer|min:0|max:'.self::CANVAS['width'],
            'decor.*.y' => 'required|integer|min:0|max:'.self::CANVAS['height'],
            'decor.*.w' => 'required|integer|min:10|max:1000',
            'decor.*.h' => 'required|integer|min:10|max:640',
        ]);

        $error = DB::transaction(function () use ($b, $d, $r) {
            $existing = $b->floorTables()->lockForUpdate()->get()->keyBy('id');
            $keep = collect($d['tables'])->pluck('id')->filter()->map(fn ($i) => (int) $i);
            foreach ($existing->except($keep->all()) as $gone) {
                if (in_array($gone->state, ['occupied', 'reserved'], true)) return "Table {$gone->label} is {$gone->state} right now, so it can't be removed yet.";
            }
            // Free the labels first so two tables can swap names inside one save.
            $b->floorTables()->whereNotIn('id', $keep->all())->delete();
            foreach ($d['tables'] as $row) {
                if (! empty($row['id'])) {
                    abort_unless($existing->has((int) $row['id']), 422, 'That table does not belong to this business.');
                    $existing[(int) $row['id']]->update(['label' => '__tmp'.$row['id']]);
                }
            }
            foreach ($d['tables'] as $row) {
                $fields = collect($row)->only(['label', 'zone', 'capacity', 'x', 'y', 'w', 'h', 'shape'])->all();
                if (! empty($row['id'])) $existing[(int) $row['id']]->update($fields);
                else $b->floorTables()->create($fields);
            }
            $b->update(['floor_decor' => $d['decor']]);
            $this->audit($r, 'floor.saved', null, ['tables' => count($d['tables']), 'decor' => count($d['decor'])]);

            return null;
        });

        if ($error) return response()->json(['message' => $error], 409);

        return $this->plan($r);
    }
}
