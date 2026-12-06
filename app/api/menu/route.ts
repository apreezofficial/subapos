import { NextResponse } from "next/server";
import { laravelOn, lvMenuList, lvMenuSave } from "@/lib/laravel";

const demo = () => NextResponse.json({ error: "Editing the menu needs the Laravel backend. The demo menu is fixed." }, { status: 501 });

export async function GET() {
  return laravelOn() ? lvMenuList() : demo();
}
export async function POST(req: Request) {
  return laravelOn() ? lvMenuSave(null, await req.json().catch(() => ({}))) : demo();
}
