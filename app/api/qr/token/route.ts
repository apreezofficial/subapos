import { NextResponse } from "next/server";
import { signTable } from "@/lib/token";

/** Signed table tokens for printing QR codes (staff). */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const slug = u.searchParams.get("slug") ?? "";
  const n = Math.min(Math.max(Number(u.searchParams.get("tables") ?? 8), 1), 100);
  const tokens: Record<string, string> = {};
  for (let i = 1; i <= n; i++) tokens[String(i)] = signTable(slug, String(i));
  return NextResponse.json({ tokens });
}
