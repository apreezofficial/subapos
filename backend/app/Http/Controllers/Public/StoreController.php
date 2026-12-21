<?php

namespace App\Http\Controllers\Public;

use App\Http\Controllers\Controller;
use App\Models\Business;
use App\Models\DiscountCode;
use App\Services\SpinService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StoreController extends Controller
{
    public function show(string $slug): JsonResponse
    {
        $b = $this->store($slug);
        $soldOut = app(\App\Services\InventoryService::class)->soldOutProducts($b);
        $products = $b->products()->where('is_available', true)->orderBy('sort_order')->orderBy('id')->get()->each(fn ($p) => $p->setAttribute('sold_out', in_array($p->id, $soldOut, true)));

        return response()->json([
            'store' => [
                'slug' => $b->slug, 'name' => $b->name, 'type' => $b->type,
                'logo_url' => $b->storefront?->logo_url, 'header_image_url' => $b->storefront?->header_image_url,
                'primary_color' => $b->storefront?->primary_color, 'heading_font' => $b->storefront?->heading_font,
                'about' => $b->storefront?->about_text, 'highlights' => $b->storefront?->highlights ?? [], 'address' => $b->storefront?->address, 'map_link' => $b->storefront?->map_link, 'visit_note' => $b->storefront?->visit_note,
                'game_title' => $b->storefront?->game_title, 'game_text' => $b->storefront?->game_text, 'game_sound' => $b->storefront?->game_sound ?? true, 'phone' => $b->phone, 'city' => $b->city,
                'accepting_orders' => ($state = $b->orderingState())['open'], 'ordering_reason' => $state['reason'], 'ordering_message' => $state['message'],
                'reservations_enabled' => (bool) $b->reservations_enabled, 'spin_enabled' => (bool) $b->spin_enabled, 'hours' => $b->opening_hours, 'timezone' => $b->timezone, 'prep_minutes' => (int) $b->prep_minutes,
            ],
            'categories' => $b->categories()->orderBy('sort_order')->get(['id', 'name']),
            'products' => $products->where('is_extra', false)->values(),
            'extras' => $products->where('is_extra', true)->values(),
        ]);
    }

    /** Public screen feed: anonymous call numbers only. Never names, phones or items. */
    public function nowServing(string $slug): JsonResponse
    {
        $open = $this->store($slug)->orders()->whereIn('status', ['placed', 'preparing', 'ready'])->where('paid_at', '>=', now()->subHours(12))->orderBy('paid_at')->get(['tag', 'status']);

        return response()->json([
            'ready' => $open->where('status', 'ready')->pluck('tag')->values(),
            'preparing' => $open->whereIn('status', ['placed', 'preparing'])->pluck('tag')->values(),
        ]);
    }

    public function verifyTable(string $slug, Request $r): JsonResponse
    {
        $this->store($slug);

        return response()->json(['valid' => \App\Support\TableToken::valid($slug, $r->query('table'), $r->query('t'))]);
    }

    public function spin(string $slug, SpinService $spins): JsonResponse
    {
        $result = $spins->spin($this->store($slug));
        return response()->json([
            'prize' => ['id' => $result['prize']->id, 'label' => $result['prize']->label, 'kind' => $result['prize']->kind, 'value' => $result['prize']->value !== null ? (float) $result['prize']->value : null],
            'reward_token' => $result['token'],
        ]);
    }

    public function checkCode(string $slug, Request $r): JsonResponse
    {
        $d = $r->validate(['code' => 'required|string']);
        $code = DiscountCode::where('business_id', $this->store($slug)->id)->where('code', strtoupper($d['code']))->first();
        abort_unless($code?->isUsable(), 422, 'Invalid or expired code.');

        return response()->json(['code' => $code->code, 'percent' => $code->percent, 'amount' => $code->amount]);
    }

    private function store(string $slug): Business
    {
        return Business::where('slug', $slug)->whereHas('storefront', fn ($q) => $q->where('is_published', true))->firstOrFail();
    }
}
