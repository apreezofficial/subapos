import { NextResponse } from "next/server";
import { laravelOn, lvIntentGet } from "@/lib/laravel";
import { db } from "@/lib/db";
import { expireIfNeeded, verifyOpenAttempt } from "@/lib/commerce";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (laravelOn()) return lvIntentGet(id);
  const i = db.intents.get(id);
  if (!i) return NextResponse.json({ error: "Checkout not found" }, { status: 404 });
  expireIfNeeded(i);
  // Paystack only sends webhooks for successful payments, so a customer coming back (or this page polling) triggers a verify.
  if (i.status === "pending") await verifyOpenAttempt(id);
  const attempts = [...db.attempts.values()].filter((a) => a.intentId === id).sort((a, b) => b.createdAt - a.createdAt);
  const open = attempts.find((a) => a.status === "pending");
  const latest = attempts[0];
  return NextResponse.json({
    intent: { id: i.id, ref: i.ref, status: i.status, totalMinor: i.totalMinor, currency: i.currency, expiresAt: i.expiresAt, storeSlug: i.storeSlug, orderId: i.orderId, table: i.table },
    attempt: latest ? { status: latest.status, method: latest.method, provider: latest.provider, checkoutUrl: latest.status === "pending" ? latest.checkoutUrl : undefined } : null,
    txnId: open?.provider === "mock" ? open.providerTxnId : undefined, // sandbox only
  });
}
