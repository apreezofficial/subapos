import { NextResponse } from "next/server";
import { laravelOn, lvNowServing } from "@/lib/laravel";
import { db } from "@/lib/db";

/** Public screen feed: anonymous order numbers only. No names, phones or items. */
export async function GET(req: Request) {
  if (laravelOn()) return lvNowServing(new URL(req.url).searchParams.get("store") ?? "");
  const slug = new URL(req.url).searchParams.get("store");
  const open = [...db.orders.values()].filter((o) => (!slug || o.storeSlug === slug) && o.status !== "picked_up").sort((a, b) => a.createdAt - b.createdAt);
  return NextResponse.json({ ready: open.filter((o) => o.status === "ready").map((o) => o.tag), preparing: open.filter((o) => o.status !== "ready").map((o) => o.tag) });
}
