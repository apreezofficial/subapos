import { NextResponse } from "next/server";
import { laravelOn, lvReportX } from "@/lib/laravel";
import { db, toMinor } from "@/lib/db";
import { audit, currentShift, expectedDrawer } from "@/lib/commerce";

/** X-report: an interim snapshot. It never closes or resets the shift. */
export async function GET() {
  if (laravelOn()) return lvReportX();
  const shift = currentShift();
  const start = shift?.openedAt ?? new Date().setHours(0, 0, 0, 0);
  const orders = [...db.orders.values()].filter((o) => o.paidAt >= start);
  const by: Record<string, number> = { cash: 0, momo: 0, card: 0 };
  let gross = 0, discounts = 0, refunds = 0;
  for (const o of orders) {
    gross += toMinor(o.subtotal);
    discounts += toMinor(o.discount) + o.pointsUsed * 10;
    refunds += o.refundedMinor;
    by[o.payment] += o.totalMinor - o.refundedMinor;
  }
  const net = gross - discounts - refunds;
  audit("staff", "report.x", shift?.id);
  return NextResponse.json({
    generatedAt: Date.now(), since: start, shiftId: shift?.id ?? null,
    grossMinor: gross, discountsMinor: discounts, refundsMinor: refunds, taxMinor: 0, taxNote: "No tax rule configured yet", netMinor: net,
    byMethodMinor: by, transactions: orders.length,
    drawer: shift ? { floatMinor: shift.floatMinor, cashSalesMinor: shift.cashSalesMinor, moves: shift.moves, expectedMinor: expectedDrawer(shift) } : null,
  });
}
