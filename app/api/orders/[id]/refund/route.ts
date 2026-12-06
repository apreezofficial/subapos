import crypto from "node:crypto";
import { laravelOn, lvRefund } from "@/lib/laravel";
import { NextResponse } from "next/server";
import { db, fromMinor } from "@/lib/db";
import { audit, currentShift } from "@/lib/commerce";
import { verifyManagerPin } from "@/lib/token";
import { PaystackError, refund as paystackRefund } from "@/lib/paystack";

/** Refunds need a reason and manager approval, can never exceed what was paid, and keep the original payment intact (credit note + ledger). */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (laravelOn()) return lvRefund(id, await req.json().catch(() => ({})));
  const b = await req.json().catch(() => ({}));
  const order = db.orders.get(id);
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  if (!verifyManagerPin(b.pin)) { audit("cashier", "refund.denied", order.id); return NextResponse.json({ error: "Manager approval required.", code: "NEEDS_APPROVAL" }, { status: 403 }); }
  const reason = String(b.reason ?? "").trim();
  if (!reason) return NextResponse.json({ error: "A reason is required." }, { status: 400 });

  const remaining = order.totalMinor - order.refundedMinor;
  const amount = b.amountMinor === undefined ? remaining : Math.floor(Number(b.amountMinor));
  if (!(amount > 0)) return NextResponse.json({ error: "Enter an amount above zero." }, { status: 400 });
  if (amount > remaining) return NextResponse.json({ error: `You can refund at most GH₵${fromMinor(remaining).toFixed(2)} on this order.` }, { status: 400 });

  // Money paid through Paystack is returned through Paystack first. If that fails nothing changes here.
  const creditNote = `CN-${String(db.refunds.length + 1).padStart(4, "0")}`;
  const paid = [...db.attempts.values()].find((a) => a.intentId === order.intentId && a.provider === "paystack" && (a.status === "verified" || a.status === "partially_refunded"));
  let providerStatus: string | undefined;
  if (paid) {
    try {
      const res = await paystackRefund({ transaction: paid.providerTxnId, amountMinor: amount, reference: creditNote.replace("-", "_") + `_${order.id.slice(-6)}`, merchantNote: reason });
      providerStatus = String(res.status ?? "pending");
    } catch (e) {
      audit("Manager", "refund.provider_failed", order.id, { amount: fromMinor(amount), error: e instanceof PaystackError ? e.message : "error" });
      return NextResponse.json({ error: "The payment provider could not process this refund. Nothing was changed. Try again." }, { status: 502 });
    }
  }

  order.refundedMinor += amount;
  order.paymentStatus = order.refundedMinor >= order.totalMinor ? "refunded" : "partially_refunded";
  const refund = { id: `RF-${crypto.randomBytes(3).toString("hex").toUpperCase()}`, creditNote, orderId: order.id, amountMinor: amount, reason, by: "Manager", at: Date.now(), status: "confirmed" as const, providerStatus };
  db.refunds.unshift(refund);
  const attempt = [...db.attempts.values()].find((a) => a.intentId === order.intentId && a.status === "verified");
  if (attempt) attempt.status = order.paymentStatus === "refunded" ? "refunded" : "partially_refunded";
  const shift = currentShift();
  if (order.payment === "cash" && shift) shift.moves.push({ type: "out", amountMinor: amount, reason: `Refund ${order.id}`, at: Date.now() });
  audit("Manager", "refund", order.id, { amount: fromMinor(amount), reason, creditNote: refund.creditNote });
  return NextResponse.json({ refund, order });
}
