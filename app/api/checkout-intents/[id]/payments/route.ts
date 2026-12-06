import { NextResponse } from "next/server";
import { laravelOn, lvPay } from "@/lib/laravel";
import { startPayment } from "@/lib/commerce";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (laravelOn()) return lvPay(id, (await req.json().catch(() => ({}))).method);
  const b = await req.json().catch(() => ({}));
  const r = await startPayment(id, b.method, new URL(req.url).origin);
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
  const a = r.attempt;
  // checkoutUrl is the hosted Paystack page to send the customer to.
  return NextResponse.json({ attempt: { id: a.id, status: a.status, method: a.method, provider: a.provider, checkoutUrl: a.checkoutUrl } }, { status: 201 });
}
