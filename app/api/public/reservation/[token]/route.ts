import { NextResponse } from "next/server";
import { laravelOn, lvPublic } from "@/lib/laravel";

const off = () => NextResponse.json({ error: "Table booking needs the Laravel backend." }, { status: 501 });
/** The guest's own booking, by its private link. */
export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  if (!laravelOn()) return off();
  return lvPublic(`/reservations/${encodeURIComponent((await params).token)}`, "GET");
}
/** Cancel it. */
export async function DELETE(_: Request, { params }: { params: Promise<{ token: string }> }) {
  if (!laravelOn()) return off();
  return lvPublic(`/reservations/${encodeURIComponent((await params).token)}/cancel`, "POST", {});
}
