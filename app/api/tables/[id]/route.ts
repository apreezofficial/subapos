import { NextResponse } from "next/server";
import { laravelOn, lvTablePatch } from "@/lib/laravel";
import { db, type TableState } from "@/lib/db";
import { audit } from "@/lib/commerce";

const STATES: TableState[] = ["available", "reserved", "occupied", "cleaning", "unavailable"];

/** Optimistic concurrency: two staff changing the same table at once can't both win. */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (laravelOn()) return lvTablePatch(id, await req.json().catch(() => ({})));
  const { state, expectedVersion } = await req.json().catch(() => ({}));
  const t = db.tables.find((x) => x.id === id);
  if (!t) return NextResponse.json({ error: "Table not found" }, { status: 404 });
  if (!STATES.includes(state)) return NextResponse.json({ error: "Invalid state" }, { status: 400 });
  if (expectedVersion !== t.version) return NextResponse.json({ error: "Someone else just changed this table. Refreshed.", table: t }, { status: 409 });
  const from = t.state;
  t.state = state;
  t.version++;
  audit("staff", "table.state", `table ${t.label}`, { from, to: state });
  return NextResponse.json({ table: t });
}
