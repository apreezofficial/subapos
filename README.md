# PastaPOS


Restaurant POS and management platform by Geeks Global Solutions: in-store sales, prepaid online ordering, kitchen coordination, table QR menus, loyalty and reporting. It follows the *PastaPOS PRD v1.1*; what is built and what is not is tracked in [docs/PRD-STATUS.md](docs/PRD-STATUS.md).

**The release rule:** no order reaches the kitchen, the order queue or a staff notification until the server has verified full payment. There is no pay-later option.

| Folder | What | Notes |
| --- | --- | --- |
| `/` (Next.js 16) | Marketing site, storefront, staff POS and dashboard | Runs on an in-memory demo backend, or on the API below |
| `backend/` (Laravel 13) | Multi-tenant REST API, payments, orders, reports | See [backend/README.md](backend/README.md) and [backend/deploy/README.md](backend/deploy/README.md) |

## Run it locally

```bash
npm install
npm run dev          # http://localhost:3000
```

Without `LARAVEL_API_URL` the app uses its built-in demo data. To run against the API, start it (see `backend/README.md`) and set `LARAVEL_API_URL` as described below.

## Tests and checks

```bash
npm run lint
npm run build
npm run test:payments    # end-to-end payment gate (needs the app running; see below)
npm run test:paystack    # Paystack flow against a faked provider
cd backend && php artisan test
```

## Running against Laravel

Set `LARAVEL_API_URL` (for example `http://127.0.0.1:8000`) and the Next app proxies every call to the Laravel API through `lib/laravel.ts`. Sign in at `/login` (seeded owner `demo@pastapos.test` / `password`, manager PIN `1234`; cashier `cashier@pastapos.test`; kitchen `kitchen@pastapos.test`; pickup `pickup@pastapos.test`; stock officer `stock@pastapos.test`; accountant `accountant@pastapos.test`; platform administrator `admin@pastapos.test`, whose console is `/platform`). New businesses register on `/setup`, which also sets the owner PIN. Without `LARAVEL_API_URL` the in-memory demo backend is used. `RATE_LIMIT_MULTIPLIER` in the backend `.env` scales API rate limits for load tests. End to end check: `BASE_URL=http://localhost:3020 STAFF_EMAIL=cashier@pastapos.test OWNER_EMAIL=demo@pastapos.test node scripts/payment-gate.test.mjs`.

## Push notifications (Pusher)

Pusher Channels updates open dashboards live, and Pusher Beams sends push notifications to staff phones even when the app is closed (new online and table orders, orders ready). Create a Beams instance and a Channels app at pusher.com, then set the keys in `.env.example` (frontend) and `backend/.env.example` (Laravel). Staff tap "Turn on order alerts" in the dashboard once per device. Devices sign in to Beams as `store-<slug>` through `/api/beams/token`, which only issues a token for the store you are signed in to. Everything is optional: with no keys the app polls and nothing is sent. Beams needs HTTPS (or localhost) and works from the installed PWA.
