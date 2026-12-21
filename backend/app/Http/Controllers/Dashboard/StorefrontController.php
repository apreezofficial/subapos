<?php

namespace App\Http\Controllers\Dashboard;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StorefrontController extends DashboardController
{
    public function show(Request $r): JsonResponse
    {
        $b = $this->business($r);
        return response()->json(['business' => $b->only(['id', 'name', 'slug', 'type', 'phone', 'city']), 'storefront' => $b->storefront]);
    }

    /** Words on the public page: About, Visit and the Spin-to-win invitation. Owners and managers edit these in Settings. */
    public function story(Request $r): JsonResponse
    {
        $this->allowWide($r, ['owner', 'manager']);
        $d = $r->validate([
            'about_text' => 'nullable|string|max:1500',
            'highlights' => 'nullable|array|max:6',
            'highlights.*' => 'string|max:80',
            'address' => 'nullable|string|max:255',
            'map_link' => ['nullable', 'url', 'max:500'],
            'visit_note' => 'nullable|string|max:500',
            'game_title' => 'nullable|string|max:80',
            'game_text' => 'nullable|string|max:300',
            'game_sound' => 'sometimes|boolean',
        ]);
        $b = $this->business($r);
        $sf = $b->storefront()->firstOrCreate([]);
        $sf->update($d);
        $this->audit($r, 'storefront.story_updated');

        return response()->json(['ok' => true]);
    }

    private const THEME_FIELDS = ['logo_url', 'header_image_url', 'primary_color', 'heading_font'];

    private function themeRules(): array
    {
        return [
            'logo_url' => ['sometimes', 'nullable', 'string', function (string $attr, mixed $v, \Closure $fail) {
                if ($v === null || $v === '') return;
                if (preg_match('#^https?://\S+$#i', $v) && strlen($v) <= 2000) return;
                if (preg_match('#^data:image/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$#', $v) && strlen($v) <= 300000) return;
                $fail('Use an image link or a small image (under about 200 KB).');
            }],
            'header_image_url' => 'sometimes|nullable|url|max:2000',
            'primary_color' => ['sometimes', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'heading_font' => 'sometimes|in:sans,serif,mono',
        ];
    }

    private function liveTheme($sf): array
    {
        return collect(self::THEME_FIELDS)->mapWithKeys(fn ($k) => [$k => $sf?->{$k}])->all();
    }

    /** The published theme, the unpublished draft (if any) and the history that can be restored. */
    public function theme(Request $r): JsonResponse
    {
        $this->allowWide($r, ['owner', 'manager']);
        $b = $this->business($r);
        $sf = $b->storefront;

        return response()->json([
            'live' => $this->liveTheme($sf), 'draft' => $sf?->draft, 'published_at' => $sf?->published_at,
            'revisions' => \App\Models\ThemeRevision::where('business_id', $b->id)->latest('id')->limit(20)->get(['id', 'snapshot', 'label', 'created_at']),
        ]);
    }

    /** Saves changes as a draft. The live page does not change until Publish. */
    public function saveDraft(Request $r): JsonResponse
    {
        $this->allowWide($r, ['owner', 'manager']);
        $b = $this->business($r);
        $d = $r->validate($this->themeRules());
        $sf = $b->storefront()->firstOrCreate([]);
        $sf->update(['draft' => array_merge($sf->draft ?? $this->liveTheme($sf), $d)]);
        $this->audit($r, 'storefront.draft_saved');

        return response()->json(['draft' => $sf->fresh()->draft]);
    }

    public function discardDraft(Request $r): JsonResponse
    {
        $this->allowWide($r, ['owner', 'manager']);
        $this->business($r)->storefront()->update(['draft' => null]);

        return response()->json(['ok' => true]);
    }

    public function publish(Request $r): JsonResponse
    {
        $this->allowWide($r, ['owner', 'manager']);
        $b = $this->business($r);
        $sf = $b->storefront;
        abort_unless($sf?->draft, 409, 'There is nothing to publish.');

        return $this->apply($r, $b, $sf->draft, 'Published');
    }

    /** Puts an earlier published theme back on the live page. The restore is itself recorded in the history. */
    public function restore(Request $r, \App\Models\ThemeRevision $revision): JsonResponse
    {
        $this->allowWide($r, ['owner', 'manager']);
        $b = $this->business($r);
        abort_unless($revision->business_id === $b->id, 404);

        return $this->apply($r, $b, $revision->snapshot, "Restored #{$revision->id}");
    }

    private function apply(Request $r, $b, array $theme, string $label): JsonResponse
    {
        $theme = array_intersect_key($theme, array_flip(self::THEME_FIELDS));
        $sf = $b->storefront()->firstOrCreate([]);
        $sf->update($theme + ['draft' => null, 'published_at' => now()]);
        \App\Models\ThemeRevision::create(['business_id' => $b->id, 'snapshot' => $this->liveTheme($sf->fresh()), 'label' => $label, 'published_by' => $r->user()->id]);
        $this->audit($r, 'storefront.'.strtolower(strtok($label, ' ')));

        return response()->json(['live' => $this->liveTheme($sf->fresh()), 'published_at' => $sf->fresh()->published_at]);
    }

    public function update(Request $r): JsonResponse
    {
        $this->allowWide($r, ['owner', 'manager']);
        $b = $this->business($r);
        $d = $r->validate([
            'name' => 'sometimes|string|max:120',
            'type' => 'sometimes|in:restaurant,cafe,retail',
            'logo_url' => ['nullable', 'string', function (string $attr, mixed $v, \Closure $fail) {
                if ($v === null || $v === '') return;
                if (preg_match('#^https?://\S+$#i', $v) && strlen($v) <= 2000) return;
                if (preg_match('#^data:image/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$#', $v) && strlen($v) <= 300000) return;
                $fail('Use an image link or a small image (under about 200 KB).');
            }],
            'header_image_url' => 'nullable|url|max:2000',
            'primary_color' => ['sometimes', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'heading_font' => 'sometimes|in:sans,serif,mono',
            'is_published' => 'sometimes|boolean',
        ]);

        $b->update(array_intersect_key($d, array_flip(['name', 'type'])));
        $b->storefront()->updateOrCreate([], array_diff_key($d, array_flip(['name', 'type'])));
        $this->audit($r, 'storefront.updated');

        return response()->json(['business' => $b->fresh()->only(['id', 'name', 'slug', 'type']), 'storefront' => $b->storefront()->first()]);
    }
}
