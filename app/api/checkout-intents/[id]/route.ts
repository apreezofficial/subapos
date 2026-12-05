import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { expireIfNeeded } from "@/lib/commerce";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const i = db.intents.get(id);
  if (!i) return NextResponse.json({ error: "Checkout not found" }, { status: 404 });
  expireIfNeeded(i);
  const attempts = [...db.attempts.values()].filter((a) => a.intentId === id).sort((a, b) => b.createdAt - a.createdAt);
  const open = attempts.find((a) => a.status === "pending");
  return NextResponse.json({
    intent: { id: i.id, ref: i.ref, status: i.status, totalMinor: i.totalMinor, currency: i.currency, expiresAt: i.expiresAt, storeSlug: i.storeSlug, orderId: i.orderId, table: i.table },
    attempt: attempts[0] ? { status: attempts[0].status, method: attempts[0].method } : null,
    txnId: open?.providerTxnId, // sandbox only: lets the demo gateway panel act on the pending transaction
  });
}
