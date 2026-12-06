import { NextResponse } from "next/server";
import { laravelOn, lvMenuDelete, lvMenuSave } from "@/lib/laravel";

const demo = () => NextResponse.json({ error: "Editing the menu needs the Laravel backend. The demo menu is fixed." }, { status: 501 });

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return laravelOn() ? lvMenuSave(id, await req.json().catch(() => ({}))) : demo();
}
export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return laravelOn() ? lvMenuDelete(id) : demo();
}
