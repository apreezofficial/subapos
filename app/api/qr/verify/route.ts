import { NextResponse } from "next/server";
import { verifyTable } from "@/lib/token";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const valid = verifyTable(u.searchParams.get("slug") ?? "", u.searchParams.get("table") ?? "", u.searchParams.get("t") ?? "");
  return NextResponse.json({ valid });
}
