import { NextResponse } from "next/server";
import { laravelOn, lvPublic } from "@/lib/laravel";

/** A guest asks for a table. No sign-in; the restaurant must have turned bookings on. */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!laravelOn()) return NextResponse.json({ error: "Table booking needs the Laravel backend." }, { status: 501 });
  return lvPublic(`/stores/${encodeURIComponent((await params).slug)}/reservations`, "POST", await req.json().catch(() => ({})));
}
