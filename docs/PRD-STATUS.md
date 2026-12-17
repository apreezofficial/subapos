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
| PAY-07 refund + chargeback preserve ledger | Refunds: done (partial/full, credit note, capped, audited). Chargeback/dispute flow: not built |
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
| TAB-12/13 reservations | Not built | not yet |
| KIT-11 stations, split tickets, order ready only when all ready | Done | Done |
| PICK-11 now-serving screen + collection code handover | Done (numbers only on the public screen, duplicate handover blocked) | Done (feed + handover; bad attempts audited) |
| WEB-01 / QR-01 signed table tokens | Done | Done |
| ORD-12 customer timeline + scoped tracking | Done (private checkout id, collection code when ready) | Done |
| REP-11 X-report (non-closing) + shifts | Done | Done (reconciles to net sales and the drawer) |
| WEB-11 draft/publish/restore themes, live hours | Builder with live preview exists. Draft/restore history and opening hours not built | not yet |
| LOY-11, GAME-11 | Points and a server-decided spin wheel exist (signed single-use reward). Spend rules, expiry, campaigns and legal gating not built | partial |
| WA-11, AI-11, OFF-11 | Not built (marketing mockups only) | not yet |
| OFF-12 connection status / cached shell | PWA offline shell only. No sync queue or status banner | n/a |

## Not started
Inventory ledger, recipes and reservations (INV-01/02), suppliers and purchase orders, expenses, multi-branch, staff invitations and MFA, subscriptions and the platform admin, SaaS billing, tax rules, row-level isolation, a websocket/Pusher consumer for the outbox event (the publisher itself is built), settlement reconciliation against provider files, and the 16-week plan's hardening work (security review, load and restore tests).

## Run the checks
```bash
npm run dev && npm run test:payments      # 39 payment-gate and operations checks against the demo API
npm run build && node scripts/paystack-flow.test.mjs   # 29 checks of the Paystack flow against a fake Paystack
cd backend && php artisan test            # 80 feature tests
```

## Roles (section 2)
| Role | Status |
|---|---|
| Restaurant owner, Branch manager | Done (`owner`, `manager`: everything in the business; there are no branch-scoped permissions yet because the app has one location per business) |
| Cashier, Waiter, Kitchen staff | Done (`cashier`, `waiter`, `kitchen`) |
| Pickup and dispatch staff | Done (`pickup`: sees orders and confirms handover with the collection code; nothing else) |
| Stock officer | Done (`stock`: sees the menu and changes stock counts only, each change audited; the Stock screen) |
| Accountant | Done (`accountant`: read-only orders, payments and reconciliation, shift view, X-report, today's numbers and the audit log; cannot change anything) |
| Customer | Partly: ordering, paying and tracking through a private link; no customer accounts yet |
| GGS platform administrator | Not built (tenant list, plans, billing) |
| Invitations that expire; role change revokes access; branch scope | Not built |

Every role list lives in `backend/app/Support/Roles.php` and is enforced in the Laravel controllers; the dashboard only hides screens a role cannot use. Demo logins (password `password`): `pickup@`, `stock@` and `accountant@pastapos.test`, next to the existing `cashier@` and `kitchen@`.
