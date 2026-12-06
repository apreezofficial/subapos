import crypto from "node:crypto";
import { laravelOn, lvStaffOrder } from "@/lib/laravel";
import { NextResponse } from "next/server";
import { db, fromMinor } from "@/lib/db";
import { announce } from "@/lib/pusher";
import { audit, createIntent, createPaidOrder, currentShift, priceCart, publicOrderEvent, type PriceInput } from "@/lib/commerce";
import { verifyManagerPin } from "@/lib/token";

const DISCOUNT_LIMIT_PERCENT = 10; // above this, a manager must approve

/** Terminal (cashier/waiter) checkout. Cash is confirmed by the cashier and needs an open shift. Mobile money and card go through the gateway like every other order. */
export async function POST(req: Request) {
  if (laravelOn()) return lvStaffOrder(await req.json().catch(() => ({})));
  const b = await req.json().catch(() => ({}));
  const kind = b.kind === "takeaway" || b.kind === "delivery" ? b.kind : "dine_in";
  const method = b.method === "momo" || b.method === "card" ? b.method : "cash";
  const table = kind === "dine_in" ? String(b.table ?? "") : undefined;
  const name = kind === "dine_in" ? `Table ${table}` : kind === "takeaway" ? "Takeaway" : "Delivery";
  const input: PriceInput = { storeSlug: b.storeSlug, lines: b.lines };

  if (b.discount && Number(b.discount.value) > 0) {
    const d = { type: b.discount.type === "amount" ? "amount" : "percent", value: Number(b.discount.value) } as const;
    const base = priceCart(input);
    if (!base.ok) return NextResponse.json({ error: base.error }, { status: 400 });
    if (!String(b.discount.reason ?? "").trim()) return NextResponse.json({ error: "A reason is required for a discount." }, { status: 400 });
    const pct = d.type === "percent" ? d.value : (d.value * 100 * 100) / base.priced.subtotalMinor;
    if (pct > DISCOUNT_LIMIT_PERCENT && !verifyManagerPin(b.discount.pin)) {
      audit("cashier", "discount.denied", undefined, { pct: Math.round(pct) });
      return NextResponse.json({ error: `Discounts above ${DISCOUNT_LIMIT_PERCENT}% need manager approval.`, code: "NEEDS_APPROVAL" }, { status: 403 });
    }
    input.staffDiscount = d;
    audit(pct > DISCOUNT_LIMIT_PERCENT ? "manager" : "cashier", "discount.applied", undefined, { type: d.type, value: d.value, reason: b.discount.reason });
  }

  const shift = currentShift();
  if (method === "cash" && !shift) return NextResponse.json({ error: "Open a shift before taking cash.", code: "NO_SHIFT" }, { status: 409 });

  const r = createIntent({ ...input, channel: "pos", customer: { name, phone: "in-store" }, fulfilment: kind === "delivery" ? "delivery" : "pickup", note: [name, b.note].filter(Boolean).join(" · "), table, tag: b.tag }, null);
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
  const intent = r.intent;

  if (method !== "cash") return NextResponse.json({ intent: { id: intent.id, status: intent.status, totalMinor: intent.totalMinor } }, { status: 201 });

  // Cashier-confirmed cash: recorded as a verified payment, then released.
  const txn = `CASH-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
  db.attempts.set(txn, { id: `PA-${txn}`, intentId: intent.id, method: "cash", provider: "cashier", providerTxnId: txn, amountMinor: intent.totalMinor, currency: "GHS", status: "verified", createdAt: Date.now(), verifiedAt: Date.now() });
  const order = createPaidOrder(intent, "cash");
  shift!.cashSalesMinor += intent.totalMinor;
  audit("cashier", "cash.received", order.id, { amount: fromMinor(intent.totalMinor), shift: shift!.id });
  await announce(order.storeSlug, "order.created", publicOrderEvent(order));
  return NextResponse.json({ order }, { status: 201 });
}
