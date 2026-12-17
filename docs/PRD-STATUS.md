# PastaPOS PRD v1.1: build status

Source: *PastaPOS PRD v1.1* (Geeks Global Solutions), 03 Dec 2026. This file records what is built, where, and what is not. "Demo" = the Next.js app in this repo (in-memory data, same rules as the PRD). "Laravel" = `backend/`.

## Decisions made while building
- **Brand:** the product is written exactly **PastaPOS** everywhere: UI, docs, manifest, package name, storage keys (`pastapos:`), demo logins (`@pastapos.test`) and the contact email (`info@pastapos.com`; confirm that mailbox and domain exist before launch, PRD section 10). Not renamed: the GitHub repo (`subapos`) and the live frontend address `subapos.pxxl.pro`, which are infrastructure names.
- **Stack:** the PRD recommends ASP.NET Core. The project uses Next.js + Laravel, so the same rules are implemented there.
- **Status naming:** the PRD's `paid_queued` is `placed` in code. Payment status is a separate field.
- **Manager approval:** the demo uses a manager PIN (default `1234`, set `MANAGER_PIN`). Laravel uses roles instead.
- **Realtime:** Pusher instead of SignalR (alerts only; polling remains the fallback).

## Release rule (section 3): done in the demo and in Laravel
| ID | Status |
|---|---|
| PAY-01 unpaid never reaches kitchen/queue/notifications | Done. Orders are created only after verification. Direct order creation returns 410 |
| PAY-02 exact verified payment -> exactly one order | Done (Laravel also consumes stock and writes an outbox event) |
| PAY-03 forged webhook / wrong amount, currency or merchant | Done. Signature check, then re-read of the provider record; mismatches are quarantined |
| PAY-04 duplicate and concurrent webhooks | Done. Event-id dedupe, row locks (Laravel), unique one-order-per-intent |
| PAY-05 late payment after expiry | Done. Released only if price and stock are unchanged, else quarantined for refund |
| PAY-06 timeout / lost browser | Done: status page resumes by checkout id, the return page verifies immediately, and a scheduled reconcile (Laravel) covers missed webhooks and abandoned payments |
| PAY-07 refund + chargeback preserve ledger | Refunds: done (partial/full, credit note, capped, audited). Chargebacks: done in Laravel (Paystack dispute events and manual records, evidence, outcome by a manager, order flagged `disputed`/`chargeback`, original order and payment untouched) |
| Integer minor units | Verified amounts are integer pesewas end to end. Legacy display fields keep decimals |
| Cash only by an authorised cashier with an open shift | Done |
| No pay-later | Done. "Pay at pickup" removed everywhere |
| Real MoMo/card provider | **Paystack adapter built** (Next demo and Laravel): hosted checkout, verify-before-release, signed webhooks, refunds, reconciliation. Tested against a faked Paystack API, **not yet with live or test keys**. The sandbox provider remains for local use |

## Video-derived modules (section 11)
| ID | Demo | Laravel |
|---|---|---|
| POS-11 barcode scan | Done (keyboard-wedge + typed; unknown codes refused) | Done (unique per business, lookup refuses unknown codes) |
| POS-12 discount limits + approval, refunds | Done (10% limit, reason, manager PIN, audit) | Done (role-based) |
| POS-13 kitchen ticket only after verified payment | Done | Done (order exists only after payment) |
| TAB-11 floor states + concurrency | Done (5 states, optimistic version check) | Done (version check returns 409; paid dine-in occupies the table; handover moves it to cleaning) |
| TAB-12/13 reservations | Not built | Done (no double-booking, capacity, lead time and opening hours, public request that staff confirm, guest cancel link, never creates an order). Deposits: not built |
| KIT-11 stations, split tickets, order ready only when all ready | Done | Done |
| PICK-11 now-serving screen + collection code handover | Done (numbers only on the public screen, duplicate handover blocked) | Done (feed + handover; bad attempts audited) |
| WEB-01 / QR-01 signed table tokens | Done | Done |
| ORD-12 customer timeline + scoped tracking | Done (private checkout id, collection code when ready) | Done |
| REP-11 X-report (non-closing) + shifts | Done | Done (reconciles to net sales and the drawer) |
| WEB-11 draft/publish/restore themes, live hours | Builder with live preview. Drafts, publish and restore: done in Laravel. Opening hours, holiday closures, pause, busy cap and prep time: done (`/dashboard/settings`) | Done |
| LOY-11, GAME-11 | Points and a server-decided spin wheel exist (signed single-use reward). Spend rules, expiry, campaigns and legal gating not built | partial |
| WA-11, AI-11, OFF-11 | Not built (marketing mockups only) | not yet |
| OFF-12 connection status / cached shell | PWA offline shell only. No sync queue or status banner | n/a |

## Built since the first status
Inventory (ingredients, recipes, an append-only stock ledger, no overselling with reservations that expire with the checkout, waste, counts, low-stock alerts, valuation), suppliers and purchase orders with receiving (INV-01/02), expenses with approval, paid status and CSV export (EXP-01), configurable effective-dated tax with inclusive and exclusive rules snapshotted on every order, opening hours and ordering controls (WEB-12, ORD-02), theme drafts and restore (WEB-11), reservations (TAB-12/13), chargebacks (PAY-07), and two-step sign-in with an authenticator app (required for the platform console). Staff, branches and the platform console are in the roles section below.

## Not built
- **WhatsApp ordering and the AI sales agent (WA-11, AI-11, AI-01):** need a WhatsApp Business account and an AI provider; only marketing mockups exist.
- **Offline cash queue (OFF-11) and a sync banner (OFF-12):** only the PWA shell works offline.
- **Spin-wheel campaigns and loyalty spend rules (GAME-11, LOY-11):** the single-use spin reward and points exist; campaign limits, point expiry and the legal review the PRD asks for before activation do not.
- **Customer accounts** (guest checkout and private tracking links only), **row-level database isolation** (isolation is enforced in the application), **automatic subscription billing and renewal reminders**, **time-limited support access**, and **per-branch menus, prices, stock and floor plans**.
- **Food-cost variance reports and stock transfers between branches** (INV-02 advanced items), **reservation deposits** (TAB-13), and **an email or SMS sender** (staff invitations and booking confirmations are shown on screen for the person to pass on).

## Run the checks
```bash
npm run dev && npm run test:payments      # 39 payment-gate and operations checks against the demo API
npm run build && node scripts/paystack-flow.test.mjs   # 29 checks of the Paystack flow against a fake Paystack
cd backend && php artisan test            # 153 feature tests
```

## Roles (section 2)
| Role | Status |
|---|---|
| Restaurant owner, Branch manager | Done (`owner`, `manager`). A manager can invite and manage staff but not other managers or the owner; only the owner can make a manager |
| Cashier, Waiter, Kitchen staff | Done (`cashier`, `waiter`, `kitchen`) |
| Pickup and dispatch staff | Done (`pickup`: sees orders and confirms handover with the collection code; nothing else) |
| Stock officer | Done (`stock`: sees the menu and changes stock counts only, each change audited; the Stock screen) |
| Accountant | Done (`accountant`: read-only orders, payments and reconciliation, shift view, X-report, today's numbers and the audit log) |
| Customer | Partly: ordering, paying and tracking through a private link; no customer accounts yet |
| GGS platform administrator | Done (`platform`, no business). Console at `/platform`: tenants with plan, status and 30 day totals, subscription changes, suspend and reactivate with a reason, invoices (create, mark paid, void), plans, service health, audit. It returns totals only, never orders, customers or menus, and cannot open any restaurant screen |
| Staff invitations that expire | Done. The owner or a manager invites by email and role (and branch); the link works once, expires after 7 days, a newer invite replaces an older one, and only a hash of the link is stored. The invited person chooses their own password. There is no email sender yet: the owner copies the link to them (WhatsApp, SMS) |
| Role change revokes access | Done. Changing a role, branch or turning someone off, and resetting a password, deletes their sign-ins at once; a turned-off account is refused on every request |
| Branch scope | Done for orders, tickets, handover, refunds, shifts, the X-report and today's numbers: staff set to one branch see only that branch, and a branch-limited user cannot open business-wide screens (staff, payments, audit, discount codes, menu and table setup). Menus, prices, the floor plan and stock counts are shared by every branch; per-branch menus and tables are not built |

**Subscriptions (section 6):** plans Starter, Growth and Enterprise with entitlements (Starter and Growth: one branch, Enterprise: no limit). Prices are empty until the product owner approves them. A suspended or cancelled account, or a trial more than 7 days past its end, refuses new orders (online and at the terminal) while paid orders, the kitchen, handover, refunds and reports keep working (SAA-01). Billing is manual: invoices are created and marked paid in the console. Not built: automatic charging, renewal reminders, time-limited support access to a tenant.

Every role list lives in `backend/app/Support/Roles.php` and is enforced in the Laravel controllers; the dashboard only hides screens a role cannot use. Demo logins (password `password`): `pickup@`, `stock@`, `accountant@` and `admin@pastapos.test` (the platform administrator), next to `cashier@` and `kitchen@`. In production create the platform administrator with `php artisan platform:admin you@example.com`.
