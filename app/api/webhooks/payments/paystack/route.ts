import { NextResponse } from "next/server";
import { laravelOn, lvWebhook } from "@/lib/laravel";
import { confirmPayment } from "@/lib/commerce";
import { db } from "@/lib/db";
import { PAYSTACK_IPS, validLegacy, validTimestamped } from "@/lib/paystack";

/**
 * Paystack webhooks. Paystack only sends charge.success, retries unacknowledged events for 72 hours, and resends are not
 * idempotent, so this is safe to run any number of times. The body is only used to find the transaction: the payment is then
 * verified with a live call to Paystack before anything is released.
 */
export async function POST(req: Request) {
  if (laravelOn()) return lvWebhook("paystack", await req.text(), req.headers); // Laravel verifies the signature and the payment
  const key = process.env.PAYSTACK_SECRET_KEY ?? "";
  if (!key) return NextResponse.json({ error: "payments not configured" }, { status: 503 }); // never accept unsigned input

  if (process.env.PAYSTACK_VERIFY_IPS === "true") {
    const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
    if (!PAYSTACK_IPS.includes(ip)) return NextResponse.json({ error: "unknown sender" }, { status: 403 });
  }

  const raw = await req.text(); // the exact bytes Paystack sent: signatures are computed over these
  const ts = req.headers.get("paystack-signature");
  const legacy = req.headers.get("x-paystack-signature");
  const whsec = process.env.PAYSTACK_WEBHOOK_SECRET ?? "";
  const ok = ts && whsec ? validTimestamped(raw, ts, whsec) : !!legacy && validLegacy(raw, legacy, key);
  if (!ok) return NextResponse.json({ error: "invalid signature" }, { status: 401 });

  let ev: { event?: string; data?: { id?: number | string; reference?: string } };
  try { ev = JSON.parse(raw); } catch { return NextResponse.json({ error: "bad payload" }, { status: 400 }); }
  if (ev.event !== "charge.success") return NextResponse.json({ ok: true, ignored: ev.event ?? null });
  const reference = ev.data?.reference;
  if (!reference) return NextResponse.json({ error: "missing reference" }, { status: 400 });

  const result = await confirmPayment(reference); // idempotent
  db.webhookEvents.add(`paystack:charge.success:${ev.data?.id ?? reference}`);
  // Could not verify yet (Paystack unreachable or not settled): answer with an error so Paystack redelivers.
  if (result.outcome === "pending") return NextResponse.json({ ok: false, ...result }, { status: 503 });
  return NextResponse.json({ ok: true, ...result });
}
