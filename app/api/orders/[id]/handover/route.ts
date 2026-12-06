import { NextResponse } from "next/server";
import { laravelOn, lvHandover } from "@/lib/laravel";
import crypto from "node:crypto";
import { db } from "@/lib/db";
import { audit } from "@/lib/commerce";

/** Pickup staff confirm collection with the customer's code. Handing over twice is rejected. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (laravelOn()) return lvHandover(id, String((await req.json().catch(() => ({}))).code ?? ""));
  const { code } = await req.json().catch(() => ({ code: "" }));
  const order = db.orders.get(id);
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  if (order.status === "picked_up") return NextResponse.json({ error: "Already handed over." }, { status: 409 });
  if (order.status !== "ready") return NextResponse.json({ error: "Order is not ready yet." }, { status: 409 });
  const a = Buffer.from(String(code)), b = Buffer.from(order.collectionCode);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) { audit("pickup", "handover.bad_code", order.id); return NextResponse.json({ error: "That code does not match." }, { status: 403 }); }
  order.status = "picked_up";
  order.handover = { at: Date.now(), by: "Demo Owner" };
  const t = db.tables.find((x) => x.label === order.table);
  if (t && t.state === "occupied") { t.state = "cleaning"; t.version++; }
  audit("Demo Owner", "handover", order.id);
  return NextResponse.json({ order });
}
