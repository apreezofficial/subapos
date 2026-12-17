import { NextResponse } from "next/server";
import { laravelOn, lvForward } from "@/lib/laravel";

// The platform console (Geeks Global Solutions staff only). Laravel refuses everyone but a platform administrator.
const demo = () => NextResponse.json({ error: "The platform console needs the Laravel backend." }, { status: 501 });
type Ctx = { params: Promise<{ path?: string[] }> };
async function go(req: Request, { params }: Ctx) {
  if (!laravelOn()) return demo();
  const { path = [] } = await params;
  return lvForward(req, `/platform${path.length ? `/${path.map(encodeURIComponent).join("/")}` : ""}`);
}
export { go as GET, go as POST, go as PUT, go as DELETE };
