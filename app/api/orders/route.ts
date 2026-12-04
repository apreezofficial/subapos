import { NextResponse } from "next/server";
import { announce } from "@/lib/pusher";
import { db, MENU, POINTS_BALANCE, POINT_VALUE, WELCOME_CODE, type Order } from "@/lib/db";

export async function GET(req: Request) {
  const slug = new URL(req.url).searchParams.get("store");
  const orders = [...db.orders.values()].filter((o) => !slug || o.storeSlug === slug).sort((a, b) => b.createdAt - a.createdAt);
  return NextResponse.json({ orders });
}

export async function POST(req: Request) {
  const b = await req.json();
  if (!db.stores.has(b.storeSlug)) return NextResponse.json({ error: "Store not found" }, { status: 404 });
  if (!b.customer?.name || !b.customer?.phone) return NextResponse.json({ error: "Name and phone are required" }, { status: 400 });

  const lines = (b.lines ?? [])
    .map((l: { itemId: string; qty: number }) => {
      const item = MENU.find((m) => m.id === l.itemId);
      return item && l.qty > 0 ? { itemId: item.id, name: item.name, price: item.price, qty: Math.floor(l.qty) } : null;
    })
    .filter(Boolean) as Order["lines"];
  if (!lines.length) return NextResponse.json({ error: "Cart is empty" }, { status: 400 });

  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const pointsUsed = Math.min(Math.max(0, Math.floor(b.pointsUsed ?? 0)), POINTS_BALANCE, Math.floor(subtotal / POINT_VALUE));
  let discount = 0;
  if (String(b.code ?? "").toUpperCase() === WELCOME_CODE.code) discount += (subtotal * WELCOME_CODE.percent) / 100;
  discount += Math.max(0, Number(b.rewardAmount ?? 0)); // from spin game
  const total = Math.max(0, +(subtotal - pointsUsed * POINT_VALUE - discount).toFixed(2));

  const id = `ORD-${String(++db.seq).padStart(6, "0")}`;
  const order: Order = {
    id,
    tag: String(b.tag ?? "").trim().slice(0, 6) || String(db.seq % 1000).padStart(3, "0"),
    storeSlug: b.storeSlug,
    customer: b.customer,
    fulfilment: b.fulfilment === "delivery" ? "delivery" : "pickup",
    payment: ["momo", "card"].includes(b.payment) ? b.payment : "pay_at_pickup",
    note: b.note ?? "",
    lines,
    subtotal,
    pointsUsed,
    discount: +discount.toFixed(2),
    total,
    status: "placed",
    createdAt: Date.now(),
  };
  db.orders.set(id, order);
  await announce(order.storeSlug, "order.created", {
    id, tag: order.tag, status: order.status, total: order.total,
    customer: order.customer, fulfilment: order.fulfilment, source: order.customer.phone === "in-store" ? "pos" : "online",
  });
  return NextResponse.json({ order }, { status: 201 });
}
