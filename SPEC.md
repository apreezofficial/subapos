# PastaPOS: product spec (from promo video + flyers)

All-in-one restaurant/retail POS. Sell in-store, online and on WhatsApp from one place. Currency: GH₵ (Ghana). Stack: Next.js (App Router) for frontend and backend (route handlers / server actions).

Plans: GH₵300/month or GH₵3,000/year (save 17%).

## Modules

### In-store
- **Waiter app**: take orders at the table.
- **Kitchen app**: orders sent to the kitchen in real time.
- **Ready/Picking screen**: order status Preparing, Ready, Picking.
- **Sales and checkout**, **Shifts** (staff shifts and performance), **Audit logs**.
- **Inventory and catalog**: stock, barcodes, products.
- **Customers**: details, order history, loyalty.
- **Receipts and invoices** with tax breakdown.
- **Reports and analytics**: real-time sales (dashboard: total sales, orders, top products).
- **Works offline**: sales continue and sync when back online.

### Online
- **Storefront / website builder**: branded store (for example "A Plus Restaurant"). Builder steps: upload logo, set header image, choose primary color, heading font, pick storefront type. Public menu grid with categories, search, Add buttons.
- **Online checkout**: contact info, pickup or delivery, payment method, special instructions, order summary.
- **Live order tracking**: Placed, Preparing, Ready, Picked up (for example ORD-098070).
- **Points and discounts**: loyalty points ("Use points"), discount codes (for example WELCOME).
- **Games**: Spin-It wheel (10% off, Free item, GH₵5, Try again), a reward after ordering.
- **Digital menu (QR)**: per-store and per-table QR codes ("Order here", Table 4) opening the storefront. Subdomain format: `<store>.subapos.com`.
- **Online orders** management.

### WhatsApp
- **AI sales agent**: takes orders and answers customer questions on the website and WhatsApp, 24/7.

## Brand
- Green primary, orange CTA (`#F26A1B`-ish), light green surfaces; video uses dark bg with orange/lime/pink/blue accents.
- Domain: subapos.com. Contact: 0545514179, info@subapos.com.

## Suggested build order
1. Auth, tenant (business) model, branches, roles (owner, waiter, kitchen).
2. Catalog and inventory, POS checkout, receipts.
3. Orders pipeline: waiter, kitchen, ready screen.
4. Storefront builder and public storefront (`[store].subapos.com` via middleware), online checkout, order tracking.
5. QR menus, points and discounts, Spin-It game.
6. Reports, shifts, audit logs, offline sync.
7. WhatsApp AI agent.

## Status (MVP built from the promo video)
Done (demo data, in-memory store in `lib/db.ts`): landing, public storefront `/s/[slug]` (categories, search, cart), website builder `/dashboard/builder` (logo, header, color, font, type, live preview, publish), checkout with points + discount code (`WELCOME`) + Spin-It reward, live order tracking, kitchen board `/dashboard/kitchen`, QR menu `/s/[slug]/qr`. Backend = Next route handlers under `app/api`.
Not yet: auth/tenants, real database, payments (MoMo/card), POS/waiter/inventory/reports, subdomains, offline sync, WhatsApp AI agent.

## Repo layout
- `/` (root): Next.js frontend (currently also hosts demo route handlers in `app/api`, to be replaced by the Laravel API).
- `backend/`: Laravel 13 API with Sanctum (`php artisan serve`, then `GET /api/health`). Next step: port the store, menu and order models and endpoints here.

## Update: marketing pages + Laravel API
- Marketing site now has its own pages: `/features`, `/storefront`, `/pricing`, `/faq` (shared sections in `components/marketing.tsx`), responsive down to 390px.
- `backend/` has the full multi-tenant schema, auth, public store/order/spin endpoints, dashboard CRUD and 15 passing tests. See `backend/README.md`. **Not connected to the frontend yet.**

## Update: payment-first (PRD v1.1)
Orders now exist only after the server verifies full payment (checkout intent, signed webhook, provider re-check, atomic release, quarantine). See `docs/PRD-STATUS.md` for the full built / not-built table.
