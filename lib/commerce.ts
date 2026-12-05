// Payment-first commerce core (server only). The one rule: an order exists only after the server has verified full payment.
import crypto from "node:crypto";
import { db, fromMinor, MENU, MERCHANT_ID, POINTS_BALANCE, toMinor, WELCOME_CODE, type Attempt, type Intent, type Order, type PaymentMethod, type Station, type Ticket } from "./db";
import { announce } from "./pusher";
import { signWebhook, verifyReward, verifyTable, verifyWebhook } from "./token";

export const INTENT_TTL_MS = 15 * 60 * 1000;
const rid = (n = 8) => crypto.randomBytes(n).toString("hex");

export function audit(actor: string, action: string, subject?: string, meta?: Record<string, unknown>) {
  db.audit.unshift({ id: `AU-${rid(4)}`, at: Date.now(), actor, action, subject, meta });
  if (db.audit.length > 500) db.audit.length = 500;
}

/* ---------------- pricing ---------------- */
export type PriceInput = {
  storeSlug: string;
  lines: { itemId: string; qty: number }[];
  code?: string;
  pointsUsed?: number;
  rewardToken?: string;
  staffDiscount?: { type: "percent" | "amount"; value: number };
};
export type Priced = { lines: Intent["lines"]; subtotalMinor: number; pointsUsed: number; discountMinor: number; totalMinor: number; staffDiscountMinor: number; rewardNonce?: string };

/** All prices come from the server menu; the browser only says what and how many. */
export function priceCart(input: PriceInput): { ok: true; priced: Priced } | { ok: false; error: string } {
  if (!db.stores.has(input.storeSlug)) return { ok: false, error: "Store not found" };
  const lines: Intent["lines"] = [];
  for (const l of input.lines ?? []) {
    const m = MENU.find((x) => x.id === l.itemId);
    const qty = Math.floor(Number(l.qty));
    if (!m || !(qty > 0) || qty > 99) continue;
    lines.push({ itemId: m.id, name: m.name, unitMinor: toMinor(m.price), qty });
  }
  if (!lines.length) return { ok: false, error: "Cart is empty" };

  const subtotalMinor = lines.reduce((s, l) => s + l.unitMinor * l.qty, 0);
  const pointsUsed = Math.min(Math.max(0, Math.floor(Number(input.pointsUsed ?? 0))), POINTS_BALANCE, Math.floor(subtotalMinor / 10)); // 1 point = 10 pesewas
  let discount = 0;
  if (String(input.code ?? "").toUpperCase() === WELCOME_CODE.code) discount += Math.floor((subtotalMinor * WELCOME_CODE.percent) / 100);

  let rewardNonce: string | undefined;
  if (input.rewardToken) {
    const c = verifyReward(input.rewardToken);
    if (c && c.slug === input.storeSlug && !db.usedRewards.has(c.nonce)) {
      rewardNonce = c.nonce;
      discount += c.kind === "percent" ? Math.floor((subtotalMinor * c.value) / 100) : c.kind === "amount" ? toMinor(c.value) : c.kind === "free_item" ? Math.min(...lines.map((l) => l.unitMinor)) : 0;
    }
  }

  let staffDiscountMinor = 0;
  if (input.staffDiscount && input.staffDiscount.value > 0) {
    const v = Number(input.staffDiscount.value);
    staffDiscountMinor = input.staffDiscount.type === "percent" ? Math.floor((subtotalMinor * Math.min(v, 100)) / 100) : toMinor(v);
    discount += staffDiscountMinor;
  }

  const room = subtotalMinor - pointsUsed * 10;
  discount = Math.min(discount, room);
  return { ok: true, priced: { lines, subtotalMinor, pointsUsed, discountMinor: discount, totalMinor: room - discount, staffDiscountMinor: Math.min(staffDiscountMinor, discount), rewardNonce } };
}

/* ---------------- checkout intents ---------------- */
export type IntentInput = PriceInput & {
  channel: "online" | "pos";
  customer: { name: string; phone: string };
  fulfilment?: "pickup" | "delivery";
  note?: string;
  table?: string;
  tableToken?: string;
  tag?: string;
};

export function createIntent(input: IntentInput, idemKey?: string | null): { ok: true; intent: Intent; replay: boolean } | { ok: false; error: string; status: number } {
  if (idemKey && db.idem.has(idemKey)) {
    const existing = db.intents.get(db.idem.get(idemKey)!);
    // Only dedupe checkouts that are still open. A finished, expired or held one must not trap the customer: they get a fresh checkout.
    if (existing && expireIfNeeded(existing) && (existing.status === "awaiting_payment" || existing.status === "pending")) return { ok: true, intent: existing, replay: true };
  }
  if (!input.customer?.name?.trim() || !input.customer?.phone?.trim()) return { ok: false, error: "Name and phone are required", status: 400 };
  const p = priceCart(input);
  if (!p.ok) return { ok: false, error: p.error, status: input.lines?.length ? 400 : 400 };
  if (p.priced.totalMinor <= 0 && input.channel === "online") return { ok: false, error: "Total must be above GH₵0.00 to pay online.", status: 400 };

  // A table only counts when its signed token checks out. Staff terminals are trusted.
  let table: string | undefined;
  let channel: Intent["channel"] = input.channel;
  if (input.channel === "pos") table = input.table;
  else if (input.table && input.tableToken && verifyTable(input.storeSlug, input.table, input.tableToken)) { table = input.table; channel = "qr"; }

  if (p.priced.rewardNonce) db.usedRewards.add(p.priced.rewardNonce);
  const id = `ci_${rid(8)}`;
  const now = Date.now();
  const intent: Intent = {
    id, ref: `PP-${id.slice(3).toUpperCase()}`, storeSlug: input.storeSlug, channel, table,
    customer: { name: input.customer.name.trim(), phone: input.customer.phone.trim() },
    fulfilment: input.fulfilment === "delivery" ? "delivery" : "pickup",
    note: String(input.note ?? "").slice(0, 500), tag: input.tag?.trim().slice(0, 6) || undefined,
    lines: p.priced.lines, subtotalMinor: p.priced.subtotalMinor, pointsUsed: p.priced.pointsUsed, discountMinor: p.priced.discountMinor,
    totalMinor: p.priced.totalMinor, currency: "GHS", status: "awaiting_payment", createdAt: now, expiresAt: now + INTENT_TTL_MS,
  };
  db.intents.set(id, intent);
  if (idemKey) db.idem.set(idemKey, id);
  return { ok: true, intent, replay: false };
}

export function expireIfNeeded(intent: Intent) {
  if (intent.status === "awaiting_payment" && Date.now() > intent.expiresAt) intent.status = "expired";
  return intent;
}

/** Start a gateway attempt. A new attempt is only allowed once the previous one is resolved. */
export function startPayment(intentId: string, method: PaymentMethod): { ok: true; attempt: Attempt } | { ok: false; error: string; status: number } {
  const intent = db.intents.get(intentId);
  if (!intent) return { ok: false, error: "Checkout not found", status: 404 };
  expireIfNeeded(intent);
  if (method !== "momo" && method !== "card") return { ok: false, error: "Choose mobile money or card", status: 400 };
  if (intent.status === "paid") return { ok: false, error: "This order is already paid", status: 409 };
  if (intent.status === "pending") return { ok: false, error: "A payment is already in progress. Wait for it to finish.", status: 409 };
  if (intent.status === "expired") return { ok: false, error: "This checkout has expired. Start again.", status: 410 };
  if (intent.status === "quarantined") return { ok: false, error: "This payment is under review.", status: 409 };

  const txnId = `TX-${rid(6).toUpperCase()}`;
  db.gateway.set(txnId, { txnId, reference: intent.ref, merchantId: MERCHANT_ID, amountMinor: intent.totalMinor, currency: "GHS", status: "pending" });
  const attempt: Attempt = { id: `PA-${rid(4)}`, intentId, method, provider: "mock", providerTxnId: txnId, amountMinor: intent.totalMinor, currency: "GHS", status: "pending", createdAt: Date.now() };
  db.attempts.set(txnId, attempt);
  intent.status = "pending";
  return { ok: true, attempt };
}

/* ---------------- paid orders ---------------- */
export function buildTickets(lines: { itemId: string; name: string; qty: number }[]): Ticket[] {
  const byStation = new Map<Station, Ticket>();
  for (const l of lines) {
    const st = MENU.find((m) => m.id === l.itemId)?.station ?? "pots";
    const t = byStation.get(st) ?? { station: st, status: "queued" as const, lines: [] };
    t.lines.push({ name: l.name, qty: l.qty });
    byStation.set(st, t);
  }
  return [...byStation.values()];
}

export function deriveStatus(tickets: Ticket[]): Order["status"] {
  if (tickets.every((t) => t.status === "ready")) return "ready";
  if (tickets.some((t) => t.status !== "queued")) return "preparing";
  return "placed";
}

/** Single place orders are created. Only call after the payment is verified (or cashier-confirmed). */
export function createPaidOrder(intent: Intent, method: PaymentMethod): Order {
  const id = `ORD-${String(++db.seq).padStart(6, "0")}`;
  const lines = intent.lines.map((l) => ({ itemId: l.itemId, name: l.name, price: fromMinor(l.unitMinor), qty: l.qty }));
  const now = Date.now();
  const order: Order = {
    id, tag: intent.tag || String(db.seq % 1000).padStart(3, "0"), collectionCode: String(crypto.randomInt(1000, 10000)),
    storeSlug: intent.storeSlug, intentId: intent.id, channel: intent.channel, table: intent.table, customer: intent.customer,
    fulfilment: intent.fulfilment, payment: method, paymentStatus: "verified", note: intent.note, lines,
    subtotal: fromMinor(intent.subtotalMinor), pointsUsed: intent.pointsUsed, discount: fromMinor(intent.discountMinor),
    total: fromMinor(intent.totalMinor), totalMinor: intent.totalMinor, refundedMinor: 0, status: "placed",
    tickets: buildTickets(lines), createdAt: now, paidAt: now,
  };
  db.orders.set(id, order);
  intent.status = "paid";
  intent.orderId = id;
  if (order.table) {
    const t = db.tables.find((x) => x.label === order.table);
    if (t) { t.state = "occupied"; t.version++; }
  }
  return order;
}

export const publicOrderEvent = (o: Order) => ({
  id: o.id, tag: o.tag, status: o.status, total: o.total, customer: o.customer, fulfilment: o.fulfilment,
  source: o.channel === "pos" ? "pos" : "online", table: o.table,
});

/* ---------------- verification ---------------- */
export type ConfirmResult = { outcome: "released" | "already_released" | "pending" | "failed" | "quarantined" | "ignored"; reason?: string; orderId?: string };

/**
 * Verifies a provider transaction by re-reading the provider's own record (never the webhook body), then releases the order.
 * Everything between the checks and the writes is synchronous, so concurrent webhooks cannot create two orders.
 */
export async function confirmPayment(txnId: string): Promise<ConfirmResult> {
  const attempt = db.attempts.get(txnId);
  const provider = db.gateway.get(txnId);
  if (!attempt || !provider) return { outcome: "ignored", reason: "unknown transaction" };
  const intent = db.intents.get(attempt.intentId);
  if (!intent) return { outcome: "ignored", reason: "unknown checkout" };

  if (attempt.status === "verified") return { outcome: "already_released", orderId: intent.orderId };
  if (provider.status === "pending") return { outcome: "pending" };
  if (provider.status === "failed") {
    attempt.status = "failed";
    if (intent.status === "pending") intent.status = Date.now() > intent.expiresAt ? "expired" : "awaiting_payment";
    return { outcome: "failed" };
  }

  const quarantine = (type: "amount_mismatch" | "late_payment_unavailable" | "excess_payment", detail: string): ConfirmResult => {
    db.exceptions.unshift({ id: `EX-${rid(4)}`, type, intentId: intent.id, txnId, detail, at: Date.now(), resolved: false });
    attempt.status = "refund_pending";
    if (!intent.orderId) intent.status = "quarantined";
    audit("system", `payment.${type}`, intent.id, { txnId, detail });
    return { outcome: "quarantined", reason: detail };
  };

  if (provider.merchantId !== MERCHANT_ID || provider.reference !== intent.ref || provider.currency !== intent.currency || provider.amountMinor !== intent.totalMinor) {
    return quarantine("amount_mismatch", `Provider reported ${provider.currency} ${fromMinor(provider.amountMinor).toFixed(2)}, expected ${intent.currency} ${fromMinor(intent.totalMinor).toFixed(2)}`);
  }
  if (intent.orderId) return quarantine("excess_payment", "A second successful payment arrived for an order that is already released");

  if (Date.now() > intent.expiresAt) {
    // Late payment: only release if everything is still available at the same price.
    const changed = intent.lines.some((l) => { const m = MENU.find((x) => x.id === l.itemId); return !m || toMinor(m.price) !== l.unitMinor; });
    if (changed) return quarantine("late_payment_unavailable", "Payment arrived after expiry and prices or availability changed");
  }

  attempt.status = "verified";
  attempt.verifiedAt = Date.now();
  const order = createPaidOrder(intent, attempt.method);
  audit("system", "payment.verified", order.id, { txnId, amountMinor: intent.totalMinor });
  await announce(order.storeSlug, "order.created", publicOrderEvent(order));
  return { outcome: "released", orderId: order.id };
}

/** Authenticates and processes a provider webhook. The body's claims are ignored; confirmPayment re-reads the provider record. */
export async function handleWebhook(raw: string, signature: string | null): Promise<{ status: number; body: Record<string, unknown> }> {
  if (!verifyWebhook(raw, signature)) return { status: 401, body: { error: "invalid signature" } };
  let ev: { eventId?: string; txnId?: string };
  try { ev = JSON.parse(raw); } catch { return { status: 400, body: { error: "bad payload" } }; }
  if (!ev.eventId || !ev.txnId) return { status: 400, body: { error: "missing fields" } };
  if (db.webhookEvents.has(ev.eventId)) return { status: 200, body: { ok: true, duplicate: true } };
  db.webhookEvents.add(ev.eventId);
  const result = await confirmPayment(String(ev.txnId));
  return { status: 200, body: { ok: true, ...result } };
}

export const eventFor = (txnId: string, eventId = `evt_${rid(6)}`) => {
  const raw = JSON.stringify({ eventId, txnId, type: "payment.updated" });
  return { raw, signature: signWebhook(raw) };
};

/* ---------------- shifts ---------------- */
export const currentShift = () => { const s = db.shifts[db.shifts.length - 1]; return s && !s.closedAt ? s : null; };

export const expectedDrawer = (s: { floatMinor: number; cashSalesMinor: number; moves: { type: "in" | "out"; amountMinor: number }[] }) =>
  s.floatMinor + s.cashSalesMinor + s.moves.reduce((n, m) => n + (m.type === "in" ? m.amountMinor : -m.amountMinor), 0);
