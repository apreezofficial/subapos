import { NextResponse } from "next/server";
import { laravelOn } from "@/lib/laravel";

/** Public: which backend this copy of the app is running on (the sign-up flow differs). */
export async function GET() {
  return NextResponse.json({ laravel: laravelOn() });
}
