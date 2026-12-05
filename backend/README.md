# PastaPOS API (Laravel 13 + Sanctum)

Multi-tenant REST API for PastaPOS. **Not yet connected to the Next.js frontend**, which still uses its in-memory demo routes in `app/api`.

```bash
composer install && cp .env.example .env && php artisan key:generate
php artisan migrate --seed      # seeds the "A Plus Restaurant" demo (demo@subapos.test / password, dev only)
php artisan serve               # http://localhost:8000
php artisan test                # 15 feature tests
```

## Endpoints (`/api`)

| Area | Method & path | Notes |
|---|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` | Register creates business, owner, storefront and Spin-It prizes. Returns a Sanctum bearer token. |
| Public store | `GET /stores/{slug}` | Store theme, categories, products and extras |
| | `POST /stores/{slug}/spin` | Server picks the prize and returns a signed, single-use `reward_token` |
| | `POST /stores/{slug}/discount-codes/check` | |
| | `POST /stores/{slug}/orders` | Prices computed server-side. Accepts `discount_code`, `points_used`, `reward_token` |
| | `GET /stores/{slug}/orders/{code}` | Order tracking |
| Dashboard (auth) | `GET/PUT /dashboard/storefront` | Logo, header, color, font, publish |
| | `apiResource /dashboard/products`, `/categories`, `/discount-codes` | owner/manager only for writes |
| | `GET/POST /dashboard/orders`, `PATCH /orders/{id}/status`, `POST /orders/{id}/paid` | POS terminal + kitchen. `status` omitted = advance to next |
| | `GET /dashboard/stats/today` | |

Roles: `owner`, `manager`, `waiter`, `kitchen`. Every dashboard query is scoped to the user's business; other tenants' records return 404.

## Model
`businesses` → `storefronts`, `users`, `categories`, `products` (`is_extra` = additions), `customers` (loyalty `points`), `discount_codes`, `spin_prizes`, `orders` → `order_items`, `audit_logs`.

## Before connecting the frontend
CORS for the Next origin, image uploads (currently URLs only), payments (MoMo/card), and real-time kitchen updates (polling today, broadcasting later).
