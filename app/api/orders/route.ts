import { NextResponse } from "next/server";
import { laravelOn, lvOrders } from "@/lib/laravel";
import { db } from "@/lib/db";

/** Staff order list. Only verified, paid orders exist here, so the kitchen can never see an unpaid one. */
export async function GET(req: Request) {
  if (laravelOn()) return lvOrders(new URL(req.url).searchParams.get("store") ?? "");
  const slug = new URL(req.url).searchParams.get("store");
  const orders = [...db.orders.values()].filter((o) => !slug || o.storeSlug === slug).sort((a, b) => b.createdAt - a.createdAt);
  return NextResponse.json({ orders });
}

export async function POST() {
  return NextResponse.json({ error: "Orders are created only after verified payment. Use /api/checkout-intents." }, { status: 410 });
}
