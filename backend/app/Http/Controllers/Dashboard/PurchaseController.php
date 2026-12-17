<?php

namespace App\Http\Controllers\Dashboard;

use App\Models\Ingredient;
use App\Models\PurchaseOrder;
use App\Models\Supplier;
use App\Services\InventoryService;
use App\Support\Roles;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/** Suppliers and purchase orders (PRD INV-02). Goods arriving become receipts in the stock ledger. */
class PurchaseController extends DashboardController
{
    private const WRITERS = [Roles::OWNER, Roles::MANAGER, Roles::STOCK];
    private const READERS = [Roles::OWNER, Roles::MANAGER, Roles::STOCK, Roles::ACCOUNTANT];

    public function __construct(private InventoryService $inventory) {}

    public function suppliers(Request $r): JsonResponse
    {
        $this->allowWide($r, self::READERS);

        return response()->json(['data' => Supplier::where('business_id', $this->business($r)->id)->orderBy('name')->get()]);
    }

    public function storeSupplier(Request $r): JsonResponse
    {
        $this->allowWide($r, self::WRITERS);
        $b = $this->business($r);
        $d = $r->validate(['name' => ['required', 'string', 'max:100', Rule::unique('suppliers', 'name')->where('business_id', $b->id)], 'phone' => 'nullable|string|max:30', 'email' => 'nullable|email|max:120', 'notes' => 'nullable|string|max:190']);
        $s = Supplier::create($d + ['business_id' => $b->id]);
        $this->audit($r, 'supplier.created', $s, ['name' => $s->name]);

        return response()->json(['data' => $s], 201);
    }

    public function updateSupplier(Request $r, Supplier $supplier): JsonResponse
    {
        $this->allowWide($r, self::WRITERS);
        abort_unless($supplier->business_id === $this->business($r)->id, 404);
        $supplier->update($r->validate(['name' => ['sometimes', 'string', 'max:100', Rule::unique('suppliers', 'name')->where('business_id', $supplier->business_id)->ignore($supplier->id)], 'phone' => 'sometimes|nullable|string|max:30', 'email' => 'sometimes|nullable|email|max:120', 'notes' => 'sometimes|nullable|string|max:190', 'is_active' => 'sometimes|boolean']));

        return response()->json(['data' => $supplier->fresh()]);
    }

    public function index(Request $r): JsonResponse
    {
        $this->allowWide($r, self::READERS);
        $q = PurchaseOrder::where('business_id', $this->business($r)->id)->with(['supplier:id,name', 'lines.ingredient:id,name,unit'])->latest('id');
        if ($r->filled('status')) $q->where('status', $r->query('status'));

        return response()->json(['data' => $q->limit(100)->get()]);
    }

    public function store(Request $r): JsonResponse
    {
        $this->allowWide($r, self::WRITERS);
        $b = $this->business($r);
        $d = $r->validate([
            'supplier_id' => ['required', Rule::exists('suppliers', 'id')->where('business_id', $b->id)], 'note' => 'nullable|string|max:190',
            'lines' => 'required|array|min:1|max:60',
            'lines.*.ingredient_id' => ['required', 'integer', 'distinct', Rule::exists('ingredients', 'id')->where('business_id', $b->id)],
            'lines.*.quantity' => 'required|numeric|gt:0', 'lines.*.unit_cost_minor' => 'required|integer|min:0',
        ]);
        $po = DB::transaction(function () use ($b, $d, $r) {
            $po = PurchaseOrder::create(['business_id' => $b->id, 'supplier_id' => $d['supplier_id'], 'note' => $d['note'] ?? null, 'created_by' => $r->user()->id, 'reference' => 'PO-'.now()->format('ym').'-'.strtoupper(Str::random(5))]);
            foreach ($d['lines'] as $l) $po->lines()->create($l);

            return $po;
        });
        $this->audit($r, 'po.created', null, ['reference' => $po->reference]);

        return response()->json(['data' => $po->fresh(['supplier:id,name', 'lines.ingredient:id,name,unit'])], 201);
    }

    /** Draft to ordered (sent to the supplier). */
    public function order(Request $r, PurchaseOrder $purchaseOrder): JsonResponse
    {
        $this->allowWide($r, self::WRITERS);
        $po = $this->mine($r, $purchaseOrder);
        abort_unless($po->status === 'draft', 409, 'Only a draft can be sent.');
        $po->update(['status' => 'ordered', 'ordered_at' => now()]);
        $this->audit($r, 'po.ordered', null, ['reference' => $po->reference]);

        return response()->json(['data' => $po->fresh(['supplier:id,name', 'lines.ingredient:id,name,unit'])]);
    }

    public function cancel(Request $r, PurchaseOrder $purchaseOrder): JsonResponse
    {
        $this->allowWide($r, self::WRITERS);
        $po = $this->mine($r, $purchaseOrder);
        abort_unless(in_array($po->status, ['draft', 'ordered'], true) && $po->lines()->where('received_quantity', '>', 0)->doesntExist(), 409, 'An order with goods already received cannot be cancelled.');
        $po->update(['status' => 'cancelled']);
        $this->audit($r, 'po.cancelled', null, ['reference' => $po->reference]);

        return response()->json(['data' => $po->fresh()]);
    }

    /** Goods arrive, all or in part. Each line becomes a receipt in the ledger and updates the ingredient's cost. */
    public function receive(Request $r, PurchaseOrder $purchaseOrder): JsonResponse
    {
        $this->allowWide($r, self::WRITERS);
        $po = $this->mine($r, $purchaseOrder);
        abort_unless($po->status === 'ordered', 409, 'Send the order to the supplier before receiving goods.');
        $d = $r->validate(['invoice_number' => 'nullable|string|max:60', 'lines' => 'required|array|min:1', 'lines.*.id' => 'required|integer', 'lines.*.quantity' => 'required|numeric|gt:0']);

        DB::transaction(function () use ($po, $d, $r) {
            foreach ($d['lines'] as $in) {
                $line = $po->lines()->lockForUpdate()->find($in['id']);
                abort_unless($line, 422, 'That line is not on this order.');
                abort_if((float) $line->received_quantity + (float) $in['quantity'] > (float) $line->quantity + 0.0005, 422, 'You cannot receive more than was ordered.');
                $ing = Ingredient::findOrFail($line->ingredient_id);
                $this->inventory->record($ing, 'receipt', (float) $in['quantity'], $po->reference, $r->user()->id, ['purchase_order_id' => $po->id, 'unit_cost_minor' => $line->unit_cost_minor]);
                if ($line->unit_cost_minor > 0) $ing->update(['cost_minor' => $line->unit_cost_minor]);
                $line->increment('received_quantity', (float) $in['quantity']);
            }
            $complete = $po->lines()->get()->every(fn ($l) => (float) $l->received_quantity >= (float) $l->quantity - 0.0005);
            $po->update(['invoice_number' => $d['invoice_number'] ?? $po->invoice_number] + ($complete ? ['status' => 'received', 'received_at' => now()] : []));
        });
        $this->audit($r, 'po.received', null, ['reference' => $po->reference]);

        return response()->json(['data' => $po->fresh(['supplier:id,name', 'lines.ingredient:id,name,unit'])]);
    }

    private function mine(Request $r, PurchaseOrder $po): PurchaseOrder
    {
        abort_unless($po->business_id === $this->business($r)->id, 404);

        return $po;
    }
}
