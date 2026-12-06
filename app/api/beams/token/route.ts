import { NextResponse } from "next/server";
import { beamsOn, beamsToken, beamsUser } from "@/lib/beams-server";
import { laravelOn, lvMe } from "@/lib/laravel";

/** Beams token provider. A device only gets a token for the store it is signed in to, so pushes can't be subscribed to by guessing a slug. */
export async function GET(req: Request) {
  if (!beamsOn()) return NextResponse.json({ error: "Push notifications are not configured." }, { status: 503 });
  let slug = "a-plus-restaurant";
  if (laravelOn()) {
    const me = await lvMe();
    if (me.status !== 200) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
    slug = (await me.json()).business?.slug ?? "";
  }
  const asked = new URL(req.url).searchParams.get("user_id");
  if (!slug || asked !== beamsUser(slug)) return NextResponse.json({ error: "Not your store." }, { status: 403 });
  return NextResponse.json({ token: beamsToken(asked) });
}
