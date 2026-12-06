import crypto from "node:crypto";
import { laravelOn, lvShiftGet, lvShiftPost } from "@/lib/laravel";
import { NextResponse } from "next/server";
import { db, fromMinor } from "@/lib/db";
import { audit, currentShift, expectedDrawer } from "@/lib/commerce";
import { verifyManagerPin } from "@/lib/token";

export async function GET() {
  if (laravelOn()) return lvShiftGet();
  const s = currentShift();
  return NextResponse.json({ shift: s ? { ...s, expectedMinor: expectedDrawer(s) } : null, history: db.shifts.filter((x) => x.closedAt).slice(-5).reverse() });
}

export async function POST(req: Request) {
  if (laravelOn()) return lvShiftPost(await req.json().catch(() => ({})));
  const b = await req.json().catch(() => ({}));
  const s = currentShift();

  if (b.action === "open") {
    if (s) return NextResponse.json({ error: "A shift is already open." }, { status: 409 });
    const floatMinor = Math.floor(Number(b.floatMinor));
    if (!(floatMinor >= 0)) return NextResponse.json({ error: "Enter the opening float." }, { status: 400 });
    const shift = { id: `SH-${crypto.randomBytes(2).toString("hex").toUpperCase()}`, openedAt: Date.now(), openedBy: "Demo Owner", floatMinor, cashSalesMinor: 0, moves: [] };
    db.shifts.push(shift);
    audit("Demo Owner", "shift.open", shift.id, { float: fromMinor(floatMinor) });
    return NextResponse.json({ shift }, { status: 201 });
  }
  if (!s) return NextResponse.json({ error: "No shift is open." }, { status: 409 });

  if (b.action === "movement") {
    const amountMinor = Math.floor(Number(b.amountMinor));
    if (b.type !== "in" && b.type !== "out") return NextResponse.json({ error: "Choose cash in or cash out." }, { status: 400 });
    if (!(amountMinor > 0)) return NextResponse.json({ error: "Enter an amount above zero." }, { status: 400 });
    if (!String(b.reason ?? "").trim()) return NextResponse.json({ error: "A reason is required." }, { status: 400 });
    s.moves.push({ type: b.type, amountMinor, reason: String(b.reason).trim(), at: Date.now() });
    audit("Demo Owner", `cash.${b.type}`, s.id, { amount: fromMinor(amountMinor), reason: b.reason });
    return NextResponse.json({ shift: { ...s, expectedMinor: expectedDrawer(s) } });
  }
  if (b.action === "close") {
    if (!verifyManagerPin(b.pin)) return NextResponse.json({ error: "Manager approval required to close a shift.", code: "NEEDS_APPROVAL" }, { status: 403 });
    const countedMinor = Math.floor(Number(b.countedMinor));
    if (!(countedMinor >= 0)) return NextResponse.json({ error: "Enter the counted cash." }, { status: 400 });
    s.closedAt = Date.now();
    s.countedMinor = countedMinor;
    s.varianceMinor = countedMinor - expectedDrawer(s);
    audit("Manager", "shift.close", s.id, { variance: fromMinor(s.varianceMinor) });
    return NextResponse.json({ shift: s });
  }
  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
