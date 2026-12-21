<?php

namespace App\Support;

use App\Models\Business;

/**
 * The starter menu a new business can begin with: Ghanaian dishes, small chops and extras, from
 * database/data/ghanaian_menu.json. Prices (GH₵) are a starting point only. The photos are links to
 * public pages and their reuse rights are not verified, so each business should replace them with its own.
 */
final class SampleMenu
{
    /** A real EAN-13: 12 digits plus the check digit, so printed codes actually scan. */
    public static function ean13(string $base12): string
    {
        $sum = 0;
        foreach (str_split($base12) as $i => $d) $sum += (int) $d * ($i % 2 ? 3 : 1);

        return $base12.((10 - $sum % 10) % 10);
    }

    /** @return list<array{name:string, description:string, price:int|float, type:string, category:string, image_url:?string, is_available:bool}> */
    public static function items(): array
    {
        return json_decode(file_get_contents(database_path('data/ghanaian_menu.json')), true, 512, JSON_THROW_ON_ERROR)['items'];
    }

    public static function install(Business $b): void
    {
        $items = self::items();
        $meals = array_values(array_filter($items, fn ($i) => $i['type'] !== 'extra'));
        $extras = array_values(array_filter($items, fn ($i) => $i['type'] === 'extra'));

        $cats = collect($meals)->pluck('category')->unique()->values()->mapWithKeys(
            fn ($name, $i) => [$name => $b->categories()->updateOrCreate(['name' => $name], ['sort_order' => $i])->id]
        );

        foreach ($meals as $i => $m) {
            $b->products()->updateOrCreate(['name' => $m['name']], [
                'price' => $m['price'], 'category_id' => $cats[$m['category']], 'image_url' => $m['image_url'] ?: null, 'description' => $m['description'],
                'sort_order' => $i, 'is_available' => $m['is_available'] ?? true, 'is_extra' => false,
                'barcode' => self::ean13('6001000000'.str_pad((string) ($i + 1), 2, '0', STR_PAD_LEFT)),
                'station' => $m['category'] === 'Grills' ? 'grill' : 'pots',
            ]);
        }
        foreach ($extras as $i => $e) {
            $b->products()->updateOrCreate(['name' => $e['name']], [
                'price' => $e['price'], 'image_url' => $e['image_url'] ?: null, 'description' => $e['description'],
                'is_extra' => true, 'sort_order' => 100 + $i, 'is_available' => $e['is_available'] ?? true,
            ]);
        }
    }
}
