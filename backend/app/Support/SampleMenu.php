<?php

namespace App\Support;

use App\Models\Business;

/** The starter menu a new business can begin with: 9 Ghanaian favourites and 4 extras. Prices are only a starting point. */
final class SampleMenu
{
    private const DISHES = [
        ['1/4 Fried Chicken', 80, 'Chicken', 'photo-1626645738196-c2a7c87a8f58', 'Crispy fried quarter chicken with pepper sauce.'],
        ['1/4 Grilled Chicken', 82, 'Chicken', 'photo-1598103442097-8b74394b95c6', 'Charcoal grilled quarter chicken.'],
        ['Assorted Meat Noodles', 160, 'Noodles', 'photo-1569718212165-3a8278d5f624', 'Noodles with beef, chicken and sausage.'],
        ['Assorted Meat Jollof', 120, 'Rice', 'photo-1604329760661-e71dc83f8f26', 'Smoky jollof with assorted meat.'],
        ['Banku', 40, 'Local', 'photo-1606850780554-b55ea4dd0b70', 'Banku with hot pepper and tilapia.'],
        ['Beef Waakye', 70, 'Rice', 'photo-1547592180-85f173990554', 'Waakye with beef, egg and gari.'],
        ['Beef & Green Pepper Noodles', 110, 'Noodles', 'photo-1582878826629-29b7ad1cdc43', 'Stir-fried noodles with beef strips.'],
        ['Beef & Green Pepper Sauce', 95, 'Local', 'photo-1544025162-d76694265947', 'Beef in green pepper sauce.'],
        ['Beef Stew', 60, 'Local', 'photo-1547592166-23ac45744acd', 'Rich tomato beef stew.'],
    ];

    public static function install(Business $b): void
    {
        $cats = collect(['Chicken', 'Noodles', 'Rice', 'Local'])->mapWithKeys(
            fn ($name, $i) => [$name => $b->categories()->updateOrCreate(['name' => $name], ['sort_order' => $i])->id]
        );
        foreach (self::DISHES as $i => [$name, $price, $cat, $photo, $desc]) {
            $b->products()->updateOrCreate(['name' => $name], [
                'price' => $price, 'category_id' => $cats[$cat], 'image_url' => "https://images.unsplash.com/$photo?auto=format&fit=crop&w=600&q=70",
                'description' => $desc, 'sort_order' => $i, 'station' => ['Chicken' => 'grill', 'Noodles' => 'wok'][$cat] ?? 'pots',
            ]);
        }
        foreach ([['Pepper', 3], ['Fried Egg', 5], ['Extra Rice', 15], ['Plantain', 10]] as $i => [$name, $price]) {
            $b->products()->updateOrCreate(['name' => $name], ['price' => $price, 'is_extra' => true, 'sort_order' => 100 + $i]);
        }
    }
}
