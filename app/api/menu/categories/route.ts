import { NextResponse } from "next/server";
import { laravelOn, lvCategoryCreate } from "@/lib/laravel";

export async function POST(req: Request) {
  if (!laravelOn()) return NextResponse.json({ error: "Editing the menu needs the Laravel backend." }, { status: 501 });
  const b = await req.json().catch(() => ({}));
  return lvCategoryCreate(String(b.name ?? "").trim());
}
