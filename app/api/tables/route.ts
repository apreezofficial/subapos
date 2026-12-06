import { NextResponse } from "next/server";
import { laravelOn, lvTables } from "@/lib/laravel";
import { db } from "@/lib/db";

export async function GET() {
  if (laravelOn()) return lvTables();
  return NextResponse.json({ tables: db.tables });
}
