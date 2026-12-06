import { NextResponse } from "next/server";
import { lvRegister, laravelOn } from "@/lib/laravel";

/** Creates a business and its owner account (Laravel backend only), then signs them in. */
export async function POST(req: Request) {
  if (!laravelOn()) return NextResponse.json({ error: "Sign-up is only used with the Laravel backend." }, { status: 404 });
  return lvRegister(req, await req.json().catch(() => ({})));
}
