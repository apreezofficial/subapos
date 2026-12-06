import { NextResponse } from "next/server";
import { laravelOn, lvTrack } from "@/lib/laravel";
import { db } from "@/lib/db";

/** Customer tracking, scoped by the unguessable checkout id. Sequential order numbers can't be used to look up other people's orders. */
export async function GET(_: Request, { params }: { params: Promise<{ intentId: string }> }) {
  const { intentId } = await params;
  if (laravelOn()) return lvTrack(intentId);
  const intent = db.intents.get(intentId);
  const order = intent?.orderId ? db.orders.get(intent.orderId) : undefined;
  if (!intent || !order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  return NextResponse.json({
    order: {
      id: order.id, tag: order.tag, status: order.status, fulfilment: order.fulfilment, payment: order.payment, paymentStatus: order.paymentStatus,
      total: order.total, table: order.table, lines: order.lines, storeSlug: order.storeSlug,
      collectionCode: order.status === "ready" || order.status === "picked_up" ? order.collectionCode : undefined,
    },
  });
}
