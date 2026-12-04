import { NextResponse } from "next/server";
import { announce } from "@/lib/pusher";
import { db, STATUS_FLOW } from "@/lib/db";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const order = db.orders.get(id);
  return order ? NextResponse.json({ order }) : NextResponse.json({ error: "Order not found" }, { status: 404 });
}

// Kitchen/staff: advance to the next status (or set an explicit one).
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const order = db.orders.get(id);
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  const body = await req.json().catch(() => ({}));
  const i = STATUS_FLOW.indexOf(order.status);
  if (body.status && STATUS_FLOW.includes(body.status)) order.status = body.status;
  else if (i < STATUS_FLOW.length - 1) order.status = STATUS_FLOW[i + 1];
  await announce(order.storeSlug, "order.updated", { id: order.id, tag: order.tag, status: order.status, customer: order.customer });
  return NextResponse.json({ order });
}
