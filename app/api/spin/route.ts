import crypto from "node:crypto";
import { laravelOn, lvSpin } from "@/lib/laravel";
import { NextResponse } from "next/server";
import { SPIN_PRIZES } from "@/lib/db";
import { signReward } from "@/lib/token";

// The server decides the prize and signs it, so checkout can verify it and the browser cannot invent a reward.
export async function POST(req: Request) {
  const { slug } = await req.json().catch(() => ({ slug: "a-plus-restaurant" }));
  if (laravelOn()) return lvSpin(String(slug ?? ""));
  const index = crypto.randomInt(SPIN_PRIZES.length);
  const prize = SPIN_PRIZES[index];
  const rewardToken = prize.kind === "none" ? undefined : signReward({ slug: slug ?? "a-plus-restaurant", kind: prize.kind, value: "value" in prize ? prize.value : 0, nonce: crypto.randomUUID(), exp: Date.now() + 60 * 60 * 1000 });
  return NextResponse.json({ index, prize, rewardToken });
}
