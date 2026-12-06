import { NextResponse } from "next/server";
import { laravelOn, lvSandbox } from "@/lib/laravel";
import { db } from "@/lib/db";
import { eventFor, handleWebhook } from "@/lib/commerce";
import { paystackEnabled } from "@/lib/paystack";

/** Sandbox payment provider. Lets you play the provider's side: approve, decline, wrong amount, duplicate webhooks, late payment. */
export async function POST(req: Request, { params }: { params: Promise<{ txn: string }> }) {
  if (paystackEnabled()) return NextResponse.json({ error: "Sandbox is disabled" }, { status: 404 }); // the sandbox provider only exists without a Paystack key
  const { txn } = await params;
  if (laravelOn()) return lvSandbox(txn, String((await req.json().catch(() => ({}))).action ?? ""));
  const t = db.gateway.get(txn);
  const attempt = db.attempts.get(txn);
  if (!t || !attempt) return NextResponse.json({ error: "Unknown transaction" }, { status: 404 });
  const { action } = await req.json().catch(() => ({ action: "" }));
  const send = (id?: string) => { const e = eventFor(txn, id); return handleWebhook(e.raw, e.signature); };

  if (action === "decline") { t.status = "failed"; return NextResponse.json({ results: [(await send()).body] }); }
  if (action === "approve") { t.status = "success"; return NextResponse.json({ results: [(await send()).body] }); }
  if (action === "approve_wrong_amount") { t.status = "success"; t.amountMinor = Math.max(0, t.amountMinor - 1); return NextResponse.json({ results: [(await send()).body] }); }
  if (action === "approve_late") {
    const i = db.intents.get(attempt.intentId);
    if (i) i.expiresAt = Date.now() - 1000;
    t.status = "success";
    return NextResponse.json({ results: [(await send()).body] });
  }
  if (action === "replay") {
    // Same event twice at once, plus a fresh event for the same payment: still exactly one order.
    t.status = "success";
    const e1 = eventFor(txn, `evt_replay_${txn}`);
    const results = await Promise.all([handleWebhook(e1.raw, e1.signature), handleWebhook(e1.raw, e1.signature), send()]);
    return NextResponse.json({ results: results.map((r) => r.body) });
  }
  if (action === "forged") {
    const e = eventFor(txn);
    const r = await handleWebhook(e.raw, "0".repeat(64));
    return NextResponse.json({ results: [r.body] }, { status: 200 });
  }
  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
