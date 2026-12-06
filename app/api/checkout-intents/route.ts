import { NextResponse } from "next/server";
import { laravelOn, lvCreateIntent } from "@/lib/laravel";
import { createIntent } from "@/lib/commerce";

/** Customers never create orders directly. They create a checkout intent, pay, and the order is released after server verification. */
export async function POST(req: Request) {
  if (laravelOn()) return lvCreateIntent(await req.json().catch(() => ({})), req.headers.get("idempotency-key"));
  const b = await req.json().catch(() => ({}));
  const r = createIntent(
    {
      channel: "online", storeSlug: b.storeSlug, customer: b.customer, email: typeof b.email === "string" ? b.email : undefined, fulfilment: b.fulfilment, note: b.note,
      table: b.table, tableToken: b.tableToken, lines: b.lines, code: b.code, pointsUsed: b.pointsUsed, rewardToken: b.rewardToken,
    },
    req.headers.get("idempotency-key"),
  );
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
  const i = r.intent;
  return NextResponse.json({ intent: { id: i.id, ref: i.ref, status: i.status, totalMinor: i.totalMinor, expiresAt: i.expiresAt, table: i.table } }, { status: r.replay ? 200 : 201 });
}
