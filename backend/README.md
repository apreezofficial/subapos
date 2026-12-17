# PastaPOS API (Laravel 13 + Sanctum)

Multi-tenant REST API for PastaPOS. The Next.js app talks to it when `LARAVEL_API_URL` is set (see the root `README.md`); without it the app falls back to its in-memory demo routes in `app/api`, which follow the same rules. Build status is in `docs/PRD-STATUS.md`.

```bash
composer install && cp .env.example .env && php artisan key:generate
php artisan migrate --seed      # seeds the "A Plus Restaurant" demo (demo@pastapos.test / password, dev only)
php artisan serve               # http://localhost:8000
php artisan test                # 153 feature tests
php artisan schedule:work       # runs outbox:publish every minute (or add `schedule:run` to cron)
```

## Staff, branches and the platform console

- Staff are invited from the dashboard (`/dashboard/team`); the invitation link comes back once and is built from `FRONTEND_URL`. Links expire after `STAFF_INVITE_DAYS` (default 7).
- Create the first platform administrator on the server: `php artisan platform:admin you@example.com` (it asks for a password of at least 12 characters). They sign in at `/login` and land on `/platform`.
- `SUBSCRIPTION_GRACE_DAYS` (default 7) is how long orders are still accepted after a trial ends.
- The platform console needs two-step sign-in (`MFA_PLATFORM_REQUIRED`, default true). The first time, sign in, open `/platform`, and set it up with an authenticator app; keep the recovery codes. `MFA_ISSUER` is the name the app shows.
- Opening hours use each restaurant's `timezone` (default `Africa/Accra`). Tax rates are set by each restaurant in Settings; none are built in.
- Run `php artisan migrate --force` after pulling: inventory, tax, hours, reservations, expenses, disputes and two-step sign-in all add tables or columns.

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
| Sandbox | `POST /sandbox/gateway/{txn}` | actions: `approve`, `decline`, `approve_wrong_amount`, `approve_late`, `replay`, `forged`. Only exists when `PAYMENTS_PROVIDER=mock` |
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

## Paystack
Set `PAYMENTS_PROVIDER=paystack` and `PAYSTACK_SECRET_KEY` (use `sk_test_...` until you go live; never commit it).

- **Start:** `POST /checkouts/{publicId}/payments` creates a Paystack hosted checkout (`/transaction/initialize`, amount in pesewas, `GHS`, channel `mobile_money` or `card`) and returns `attempt.checkout_url`. Send the customer there.
- **Return page:** Paystack sends the customer back to `PAYSTACK_CALLBACK_URL` (`{slug}` and `{public_id}` are filled in) with `?reference=`. Call `POST /checkouts/{publicId}/verify` to confirm immediately.
- **Webhook:** set `https://<api-host>/api/webhooks/payments/paystack` in the Paystack dashboard (test and live are separate). It accepts the legacy `x-paystack-signature` (HMAC-SHA512 of the raw body with the secret key) and the newer timestamped `Paystack-Signature` (needs `PAYSTACK_WEBHOOK_SECRET`, rejects anything outside 300 seconds). `PAYSTACK_VERIFY_IPS=true` also restricts senders to Paystack's published IPs. It must be reachable from the internet, so localhost needs a tunnel.
- **Never trusted:** the webhook body only identifies the transaction. A live `GET /transaction/verify/:reference` must show `status: success`, our exact amount and currency, our reference and our checkout metadata before the order is released. If Paystack can't be reached, the webhook answers 503 so Paystack redelivers (it retries for 72 hours).
- **Missed webhooks, failures, abandoned payments:** Paystack only sends webhooks for successful charges, so `payments:reconcile` (scheduled every 5 minutes) verifies unresolved attempts and closes ones still unpaid after a day.
- **Refunds** (`POST /dashboard/orders/{id}/refund`) are sent to Paystack's `/refund` with a unique reference and start as `pending`. If Paystack rejects one, the whole refund (ledger included) is rolled back.
- **Email:** Paystack requires one. `customer_email` is optional at checkout; without it a placeholder at `PAYSTACK_PLACEHOLDER_EMAIL_DOMAIN` is used. Set that to a domain you own, or collect emails, before going live.

`PAYMENTS_PROVIDER=mock` (default) uses the local sandbox provider and `POST /sandbox/gateway/{txn}`. Both the sandbox and the mock webhook return 404 when Paystack is the provider.

## Model
`businesses` → `storefronts`, `users`, `categories`, `products`, `customers`, `discount_codes`, `spin_prizes`, `checkout_intents` → `payment_attempts`, `gateway_transactions` (mock provider ledger), `webhook_events`, `payment_exceptions`, `orders` → `order_items`, `refunds`, `shifts` → `cash_movements`, `outbox_events`, `audit_logs`.

## Operations
- **Outbox:** paid orders write an `outbox_events` row in the same transaction. `php artisan outbox:publish` (scheduled every minute) fires `App\Events\OutboxEventPublished` and marks the row published only if listeners succeed, so failures retry. Attach the kitchen display, notifications or websockets to that event.
- **CORS:** `CORS_ALLOWED_ORIGINS` (default `http://localhost:3000`). Bearer tokens, no cookies.
- **Stations:** `config/kitchen.php`. Each product has a `station`; orders split into one ticket per station.

## Not built yet (Laravel side)
Live-key testing of the Paystack adapter (it is tested against a faked Paystack API only), Paystack refund webhooks, image uploads, reservations, an inventory ledger and recipes, staff invitations and MFA, subscriptions and the platform admin, tax rules, and a websocket/Pusher listener on the outbox event.
