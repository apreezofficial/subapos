import { NextResponse } from "next/server";
import { laravelOn, lvQrToken } from "@/lib/laravel";
import { signTable } from "@/lib/token";

/** Signed table tokens for printing QR codes (staff). */
export async function GET(req: Request) {
  if (laravelOn()) return lvQrToken(Math.min(Math.max(Number(new URL(req.url).searchParams.get("tables") ?? 8), 1), 100));
  const u = new URL(req.url);
  const slug = u.searchParams.get("slug") ?? "";
  const n = Math.min(Math.max(Number(u.searchParams.get("tables") ?? 8), 1), 100);
  const tokens: Record<string, string> = {};
  for (let i = 1; i <= n; i++) tokens[String(i)] = signTable(slug, String(i));
  return NextResponse.json({ tokens });
}
