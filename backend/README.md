# PastaPOS API (Laravel 13 + Sanctum)

Multi-tenant REST API. **Not yet connected to the Next.js frontend**, which still uses its in-memory demo routes in `app/api` (same rules, same behaviour, see `docs/PRD-STATUS.md`).

```bash
composer install && cp .env.example .env && php artisan key:generate
php artisan migrate --seed      # seeds the "A Plus Restaurant" demo (demo@subapos.test / password, dev only)
php artisan serve               # http://localhost:8000
php artisan test                # 55 feature tests
php artisan schedule:work       # runs outbox:publish every minute (or add `schedule:run` to cron)
```

## The release rule
**No order exists until the server has verified full payment.** Customers create a *checkout intent*, pay it through the gateway, and only a verified payment creates the order (and therefore the kitchen ticket, notification and outbox event). Cash is the one exception: a cashier records it, and only while a shift is open.

1. `POST /stores/{slug}/checkouts` creates an intent. Prices are computed server-side in integer pesewas; client prices are ignored. `Idempotency-Key` is supported.
2. `POST /checkouts/{publicId}/payments` starts a gateway attempt. A new attempt is allowed only after the previous one resolved.
3. The provider calls `POST /webhooks/payments/{provider}`. The body is authenticated by HMAC signature, deduplicated by event id, then **verified against the provider's own record** (merchant, reference, amount, currency, status). The body's claims are never trusted.
4. In one transaction, with locks on the intent and attempt rows: record the payment, create exactly one order (unique `checkout_intent_id`), consume stock and write an outbox event.
5. Anything that doesn't match (wrong amount, a second payment, late payment after price/stock changed) is **quarantined** as a payment exception for finance and never reaches the kitchen.

Payment state (`pending` → `verified` → `partially_refunded` / `refunded`) is separate from order state (`placed` = paid and queued → `preparing` → `ready` → `picked_up`).

## Endpoints (`/api`)

| Area | Method & path | Notes |
|---|---|---|
| Auth | `POST /auth/register`, `/auth/login`, `/auth/logout`, `GET /auth/me` | Sanctum bearer tokens |
| Public store | `GET /stores/{slug}`, `POST /stores/{slug}/spin`, `POST /stores/{slug}/discount-codes/check` | Spin returns a signed, single-use `reward_token` |
| Checkout | `POST /stores/{slug}/checkouts`, `POST /checkouts/{publicId}/payments`, `GET /checkouts/{publicId}` | `GET` is how a customer resumes and tracks (unguessable id, not the order number). `POST /stores/{slug}/orders` returns 410 |
| Provider | `POST /webhooks/payments/{provider}` | Signature `X-Signature` = HMAC-SHA256 of the raw body |
| Sandbox | `POST /sandbox/gateway/{txn}` | actions: `approve`, `decline`, `approve_wrong_amount`, `approve_late`, `replay`, `forged`. Disabled when `PAYMENTS_MODE=live` |
| Public screen | `GET /stores/{slug}/now-serving` | Anonymous call numbers only (ready / preparing). No names, phones or items |
| Dashboard | `GET/PUT /dashboard/storefront`, `apiResource products, categories, discount-codes` | writes: owner/manager |
| | `GET/POST /dashboard/orders`, `PATCH /orders/{id}/status`, `POST /orders/{id}/refund` | POS: `method` = cash / momo / card. Cash needs an open shift. Discounts above 10% need owner/manager |
| | `PATCH /orders/{id}/tickets/{station}`, `POST /orders/{id}/handover` | Kitchen advances one station's ticket (order is Ready only when all are). Handover needs the customer's collection code, is refused twice or before ready, and is audited |
| | `GET /dashboard/products/barcode/{code}` | POS scan: known code returns the item, unknown is 404 |
| | `apiResource /dashboard/tables` | Floor states (available, reserved, occupied, cleaning, unavailable). Changes need the `expected_version` you saw, else 409 |
| | `GET /dashboard/reports/x` | Non-closing X-report: gross, discounts, refunds, per-method totals, drawer. owner/manager/cashier |
| | `GET /dashboard/shift`, `POST /shift/open`, `/shift/movements`, `/shift/close` | float, cash in/out with reasons, counted cash and variance (close: owner/manager) |
| | `GET /dashboard/payments`, `POST /payment-exceptions/{id}/resolve`, `GET /qr-tokens` | reconciliation summary, exceptions, signed table-QR tokens |

Roles: `owner`, `manager`, `cashier`, `waiter`, `kitchen`. Every dashboard query is scoped to the user's business (other tenants' records return 404). Refunds need owner/manager and a reason, can never exceed the amount paid, and keep the original payment on record with a credit note.

## Configuration (`config/payments.php`)
`PAYMENTS_MODE` (`mock` until a licensed provider adapter exists), `PAYMENT_MERCHANT_ID`, `PAYMENT_WEBHOOK_SECRET` (**set a real secret outside local dev**).

## Model
`businesses` → `storefronts`, `users`, `categories`, `products`, `customers`, `discount_codes`, `spin_prizes`, `checkout_intents` → `payment_attempts`, `gateway_transactions` (mock provider ledger), `webhook_events`, `payment_exceptions`, `orders` → `order_items`, `refunds`, `shifts` → `cash_movements`, `outbox_events`, `audit_logs`.

## Operations
- **Outbox:** paid orders write an `outbox_events` row in the same transaction. `php artisan outbox:publish` (scheduled every minute) fires `App\Events\OutboxEventPublished` and marks the row published only if listeners succeed, so failures retry. Attach the kitchen display, notifications or websockets to that event.
- **CORS:** `CORS_ALLOWED_ORIGINS` (default `http://localhost:3000`). Bearer tokens, no cookies.
- **Stations:** `config/kitchen.php`. Each product has a `station`; orders split into one ticket per station.

## Not built yet (Laravel side)
A real MoMo/card provider adapter, image uploads, reservations, an inventory ledger and recipes, staff invitations and MFA, subscriptions and the platform admin, tax rules, and a websocket/Pusher listener on the outbox event.
