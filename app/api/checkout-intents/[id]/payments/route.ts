import { NextResponse } from "next/server";
import { startPayment } from "@/lib/commerce";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const b = await req.json().catch(() => ({}));
  const r = startPayment(id, b.method);
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
  return NextResponse.json({ attempt: { id: r.attempt.id, status: r.attempt.status, method: r.attempt.method } }, { status: 201 });
}
