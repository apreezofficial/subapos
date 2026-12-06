import { NextResponse } from "next/server";
import { laravelOn, lvQrVerify } from "@/lib/laravel";
import { verifyTable } from "@/lib/token";

export async function GET(req: Request) {
  if (laravelOn()) { const q = new URL(req.url).searchParams; return lvQrVerify(q.get("slug") ?? "", q.get("table") ?? "", q.get("t") ?? ""); }
  const u = new URL(req.url);
  const valid = verifyTable(u.searchParams.get("slug") ?? "", u.searchParams.get("table") ?? "", u.searchParams.get("t") ?? "");
  return NextResponse.json({ valid });
}
