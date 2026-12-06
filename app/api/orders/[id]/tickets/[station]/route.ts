import { NextResponse } from "next/server";
import { laravelOn, lvTicket } from "@/lib/laravel";
import { db, type Station } from "@/lib/db";
import { audit, deriveStatus } from "@/lib/commerce";
import { announce } from "@/lib/pusher";

/** Kitchen: move one station's ticket forward. The whole order is Ready only when every station is Ready. */
export async function PATCH(_: Request, { params }: { params: Promise<{ id: string; station: string }> }) {
  const { id, station } = await params;
  if (laravelOn()) return lvTicket(id, station);
  const order = db.orders.get(id);
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  const t = order.tickets.find((x) => x.station === (station as Station));
  if (!t) return NextResponse.json({ error: "No ticket for that station" }, { status: 404 });
  if (t.status === "queued") { t.status = "preparing"; t.startedAt = Date.now(); }
  else if (t.status === "preparing") { t.status = "ready"; t.readyAt = Date.now(); }
  else return NextResponse.json({ error: "Ticket is already ready" }, { status: 409 });

  const before = order.status;
  order.status = deriveStatus(order.tickets);
  audit("kitchen", "ticket.advance", order.id, { station, to: t.status });
  if (order.status !== before) await announce(order.storeSlug, "order.updated", { id: order.id, tag: order.tag, status: order.status, customer: order.customer });
  return NextResponse.json({ order });
}
