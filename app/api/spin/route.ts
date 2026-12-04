import { NextResponse } from "next/server";
import { SPIN_PRIZES } from "@/lib/db";

// Server decides the prize so it can't be tampered with client-side.
export async function POST() {
  const index = Math.floor(Math.random() * SPIN_PRIZES.length);
  return NextResponse.json({ index, prize: SPIN_PRIZES[index] });
}
