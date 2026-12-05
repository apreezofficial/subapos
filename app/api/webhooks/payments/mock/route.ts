import { NextResponse } from "next/server";
import { handleWebhook } from "@/lib/commerce";

// The body is authenticated by signature, then the provider record is re-read before anything is released.
export async function POST(req: Request) {
  const raw = await req.text();
  const r = await handleWebhook(raw, req.headers.get("x-signature"));
  return NextResponse.json(r.body, { status: r.status });
}
