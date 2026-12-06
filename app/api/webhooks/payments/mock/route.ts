import { NextResponse } from "next/server";
import { laravelOn, lvWebhook } from "@/lib/laravel";
import { handleWebhook } from "@/lib/commerce";
import { paystackEnabled } from "@/lib/paystack";

// The body is authenticated by signature, then the provider record is re-read before anything is released.
export async function POST(req: Request) {
  if (laravelOn()) return lvWebhook("mock", await req.text(), req.headers);
  if (paystackEnabled()) return NextResponse.json({ error: "not found" }, { status: 404 }); // sandbox endpoint, off when Paystack is the provider
  const raw = await req.text();
  const r = await handleWebhook(raw, req.headers.get("x-signature"));
  return NextResponse.json(r.body, { status: r.status });
}
