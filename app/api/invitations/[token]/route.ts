import { NextResponse } from "next/server";
import { laravelOn, lvAcceptInvitation, lvInvitation } from "@/lib/laravel";

const demo = () => NextResponse.json({ error: "Invitations need the Laravel backend." }, { status: 501 });

/** The invitation link's page asks who invited the person. */
export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  if (!laravelOn()) return demo();
  return lvInvitation((await params).token);
}
/** The person chooses a password: the account is created and they are signed in. */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  if (!laravelOn()) return demo();
  return lvAcceptInvitation(req, (await params).token, await req.json().catch(() => ({})));
}
