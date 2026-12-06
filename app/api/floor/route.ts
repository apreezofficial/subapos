import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { laravelOn, lvFloorGet, lvFloorPut } from "@/lib/laravel";

const CANVAS = { width: 1000, height: 640 };

export async function GET() {
  if (laravelOn()) return lvFloorGet();
  // Demo tables have no drawn positions, so lay them out in a simple grid.
  const tables = db.tables.map((t, i) => ({ ...t, x: 60 + (i % 5) * 170, y: 80 + Math.floor(i / 5) * 170, w: 110, h: 110, shape: "square" as const }));
  return NextResponse.json({ canvas: CANVAS, tables, decor: [] });
}

export async function PUT(req: Request) {
  if (!laravelOn()) return NextResponse.json({ error: "Drawing the floor plan needs the Laravel backend." }, { status: 501 });
  return lvFloorPut(await req.json().catch(() => ({})));
}
