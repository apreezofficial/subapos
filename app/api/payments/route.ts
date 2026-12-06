import { NextResponse } from "next/server";
import { laravelOn, lvPaymentsGet, lvPaymentsPost } from "@/lib/laravel";
import { db } from "@/lib/db";
import { audit } from "@/lib/commerce";
import { verifyManagerPin } from "@/lib/token";

/** Finance view: payments, open exceptions, refunds, a simple reconciliation summary and the audit trail. */
export async function GET() {
  if (laravelOn()) return lvPaymentsGet();
  const payments = [...db.attempts.values()].sort((a, b) => b.createdAt - a.createdAt).slice(0, 100).map((a) => {
    const i = db.intents.get(a.intentId);
    return { ...a, ref: i?.ref, orderId: i?.orderId };
  });
  const verified = payments.filter((p) => ["verified", "partially_refunded", "refunded"].includes(p.status));
  return NextResponse.json({
    payments,
    exceptions: db.exceptions,
    refunds: db.refunds,
    audit: db.audit.slice(0, 40),
    reconciliation: {
      verifiedMinor: verified.reduce((s, p) => s + p.amountMinor, 0),
      verifiedCount: verified.length,
      pendingCount: payments.filter((p) => p.status === "pending").length,
      openExceptions: db.exceptions.filter((e) => !e.resolved).length,
      ordersWithoutPayment: [...db.orders.values()].filter((o) => !db.attempts.size || ![...db.attempts.values()].some((a) => a.intentId === o.intentId && ["verified", "partially_refunded", "refunded"].includes(a.status))).length,
    },
  });
}

export async function POST(req: Request) {
  if (laravelOn()) return lvPaymentsPost(await req.json().catch(() => ({})));
  const b = await req.json().catch(() => ({}));
  if (!verifyManagerPin(b.pin)) return NextResponse.json({ error: "Manager approval required.", code: "NEEDS_APPROVAL" }, { status: 403 });
  const ex = db.exceptions.find((e) => e.id === b.id);
  if (!ex) return NextResponse.json({ error: "Exception not found" }, { status: 404 });
  ex.resolved = true;
  const attempt = db.attempts.get(ex.txnId);
  if (attempt && b.resolution === "refunded") attempt.status = "refunded";
  audit("Manager", "exception.resolved", ex.id, { resolution: b.resolution ?? "dismissed" });
  return NextResponse.json({ exception: ex });
}
