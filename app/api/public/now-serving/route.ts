import { NextResponse } from "next/server";
import { db } from "@/lib/db";

/** Public screen feed: anonymous order numbers only. No names, phones or items. */
export async function GET(req: Request) {
  const slug = new URL(req.url).searchParams.get("store");
  const open = [...db.orders.values()].filter((o) => (!slug || o.storeSlug === slug) && o.status !== "picked_up").sort((a, b) => a.createdAt - b.createdAt);
  return NextResponse.json({ ready: open.filter((o) => o.status === "ready").map((o) => o.tag), preparing: open.filter((o) => o.status !== "ready").map((o) => o.tag) });
}
