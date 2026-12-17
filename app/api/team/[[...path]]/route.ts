import { NextResponse } from "next/server";
import { laravelOn, lvForward } from "@/lib/laravel";

// Staff management: /api/team -> Laravel /dashboard/staff (list, invitations, role changes, password resets).
const demo = () => NextResponse.json({ error: "Managing staff needs the Laravel backend." }, { status: 501 });
type Ctx = { params: Promise<{ path?: string[] }> };
async function go(req: Request, { params }: Ctx) {
  if (!laravelOn()) return demo();
  const { path = [] } = await params;
  return lvForward(req, `/dashboard/staff${path.length ? `/${path.map(encodeURIComponent).join("/")}` : ""}`);
}
export { go as GET, go as POST, go as PUT, go as DELETE };
