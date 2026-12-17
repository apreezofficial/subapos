import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { lvLogin, lvLogout, lvMe, lvMfaVerify, laravelOn } from "@/lib/laravel";

/** Who is signed in. In demo mode (no Laravel backend) it is the built-in demo owner. */
export async function GET() {
  if (laravelOn()) return lvMe();
  const store = db.stores.get("a-plus-restaurant")!;
  return NextResponse.json({ laravel: false, user: { name: "Demo Owner", email: "demo@pastapos.test", role: "owner" }, business: { slug: store.slug, name: store.name, type: store.type } });
}

export async function POST(req: Request) {
  if (!laravelOn()) return NextResponse.json({ error: "Sign-in is only used with the Laravel backend." }, { status: 404 });
  const b = await req.json().catch(() => ({}));
  if (b.challenge) return lvMfaVerify(req, String(b.challenge), String(b.code ?? ""));
  return lvLogin(req, String(b.email ?? ""), String(b.password ?? ""));
}

export async function DELETE() {
  return laravelOn() ? lvLogout() : NextResponse.json({ ok: true });
}
