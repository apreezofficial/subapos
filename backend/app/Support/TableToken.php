<?php

namespace App\Support;

/** Signed table QR tokens. A customer cannot edit the URL to claim a different table or branch. */
class TableToken
{
    public static function sign(string $slug, string $table): string
    {
        return substr(hash_hmac('sha256', "table:{$slug}:{$table}", (string) config('app.key')), 0, 20);
    }

    public static function valid(string $slug, ?string $table, ?string $token): bool
    {
        return $table !== null && $token !== null && hash_equals(self::sign($slug, $table), $token);
    }
}
