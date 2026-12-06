import { NextResponse } from "next/server";
import { laravelOn, lvStoreGet, lvStorePut } from "@/lib/laravel";
import { db, MENU } from "@/lib/db";

export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (laravelOn()) return lvStoreGet(slug);
  const store = db.stores.get(slug);
  if (!store) return NextResponse.json({ error: "Store not found" }, { status: 404 });
  return NextResponse.json({ store, menu: MENU });
}

export async function PUT(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (laravelOn()) return lvStorePut(await req.json().catch(() => ({})));
  const store = db.stores.get(slug);
  if (!store) return NextResponse.json({ error: "Store not found" }, { status: 404 });
  const body = await req.json();
  const allowed = ["name", "logo", "headerImage", "primaryColor", "headingFont", "type"] as const;
  for (const k of allowed) if (k in body) (store as Record<string, unknown>)[k] = body[k];
  return NextResponse.json({ store });
}
