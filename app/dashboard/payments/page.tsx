"use client";
import { useCallback, useEffect, useState } from "react";
import { AlertCircle, AlertTriangle, Check, ShieldCheck } from "lucide-react";
import type { Attempt, AuditEvent, Order, PaymentException, Refund } from "@/lib/db";
import { play } from "@/lib/sounds";
import { useSession } from "@/components/SessionProvider";
import DisputesPanel from "@/components/DisputesPanel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Pay = Attempt & { ref?: string; orderId?: string };
type Data = { payments: Pay[]; exceptions: PaymentException[]; refunds: Refund[]; audit: AuditEvent[]; reconciliation: { verifiedMinor: number; verifiedCount: number; pendingCount: number; openExceptions: number; ordersWithoutPayment: number } };
const g = (m: number) => `GH₵${(m / 100).toFixed(2)}`;
const PILL: Record<string, string> = { verified: "bg-mint", pending: "bg-butter", failed: "bg-blush", refund_pending: "bg-sun", partially_refunded: "bg-sky", refunded: "bg-lilac", disputed: "bg-blush", initiated: "bg-butter", expired: "bg-neutral-200" };

export default function Payments() {
  const session = useSession();
  const SLUG = session.business.slug;
  const readOnly = session.user.role === "accountant"; // reconciliation is read only for the accountant
  const [d, setD] = useState<Data | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [rf, setRf] = useState({ orderId: "", amount: "", reason: "", pin: "" });
  const [pin, setPin] = useState("");

  const load = useCallback(async () => {
    const [p, o] = await Promise.all([fetch("/api/payments").then((r) => r.json()), fetch(`/api/orders?store=${SLUG}`).then((r) => r.json())]);
    setD(p); setOrders(o.orders ?? []);
  }, [SLUG]);
  useEffect(() => { const first = setTimeout(load, 0); const t = setInterval(load, 4000); return () => { clearTimeout(first); clearInterval(t); }; }, [load]);

  async function refund() {
    const body: Record<string, unknown> = { reason: rf.reason, pin: rf.pin };
    if (rf.amount) body.amountMinor = Math.round(Number(rf.amount) * 100);
    const r = await fetch(`/api/orders/${rf.orderId}/refund`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const x = await r.json();
    if (r.ok) { play("success"); setMsg({ ok: true, text: `Refunded. Credit note ${x.refund.creditNote}.` }); setRf({ orderId: "", amount: "", reason: "", pin: "" }); }
    else { play("error"); setMsg({ ok: false, text: x.error }); }
    load();
  }
  async function resolve(id: string, resolution: "refunded" | "dismissed") {
    const r = await fetch("/api/payments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, resolution, pin }) });
    if (r.ok) { play("success"); setMsg({ ok: true, text: "Exception resolved." }); setPin(""); } else { play("error"); setMsg({ ok: false, text: (await r.json()).error }); }
    load();
  }

  if (!d) return <p className="p-8 font-bold text-ink/70">Loading…</p>;
  const card = "nb bg-white p-5 !rounded-2xl";
  const refundable = orders.filter((o) => o.totalMinor - o.refundedMinor > 0);

  return (
    <div className="p-4 sm:p-7">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Payments</h1>
      <p className="mt-1 max-w-xl text-sm font-medium text-ink/75">Money received online and by card, refunds, and customer payment disputes.</p>
      <p className="mt-1 max-w-2xl text-sm font-medium text-ink/75">Every order here was paid and verified by the server first. Exceptions are payments that did not match and were held back from the kitchen.</p>

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[["Verified payments", g(d.reconciliation.verifiedMinor), `${d.reconciliation.verifiedCount} transactions`, "bg-mint"], ["Pending", String(d.reconciliation.pendingCount), "waiting on provider", "bg-butter"], ["Open exceptions", String(d.reconciliation.openExceptions), "need finance review", d.reconciliation.openExceptions ? "bg-blush" : "bg-lilac"], ["Orders without payment", String(d.reconciliation.ordersWithoutPayment), "should always be 0", d.reconciliation.ordersWithoutPayment ? "bg-blush" : "bg-sky"]].map(([l, v, s, bg]) => (
          <div key={l} className={`nb ${bg} px-4 py-3 !rounded-2xl`}><p className="text-[11px] font-bold text-ink/75">{l}</p><p className="text-xl font-extrabold">{v}</p><p className="text-[10px] font-semibold text-ink/70">{s}</p></div>
        ))}
      </div>
      {msg && <p className={`pop mt-4 flex items-center gap-2 rounded-xl border-2 border-ink px-3 py-2 text-sm font-bold ${msg.ok ? "bg-mint" : "bg-blush"}`}>{msg.ok ? <Check size={15} /> : <AlertCircle size={15} />} {msg.text}</p>}

      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <section className={card}>
          <h2 className="flex items-center gap-2 font-extrabold"><AlertTriangle size={16} /> Exceptions</h2>
          {!d.exceptions.length && <p className="mt-3 text-sm font-semibold text-ink/70">No exceptions. Mismatched, late or duplicate payments land here.</p>}
          <div className="mt-3 space-y-2.5">
            {d.exceptions.map((e) => (
              <div key={e.id} className={`rounded-xl border-2 border-ink p-3 ${e.resolved ? "bg-cream/60 opacity-60" : "bg-blush/50"}`}>
                <p className="text-xs font-extrabold uppercase tracking-wider">{e.type.replaceAll("_", " ")} · {e.txnId}</p>
                <p className="mt-0.5 text-sm font-medium">{e.detail}</p>
                {!e.resolved && !readOnly && (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <Input type="password" value={pin} onChange={(ev) => setPin(ev.target.value)} placeholder="Manager PIN" aria-label="Manager PIN" className="!w-32 !rounded-lg !py-1.5 text-xs" />
                    <Button size="sm" onClick={() => resolve(e.id, "refunded")} className="!px-3 !text-[11px]">Mark refunded</Button>
                    <Button variant="outline" size="sm" onClick={() => resolve(e.id, "dismissed")} className="!px-3 !text-[11px]">Dismiss</Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className={`${card} ${readOnly ? "hidden" : ""}`}>
          <h2 className="flex items-center gap-2 font-extrabold"><ShieldCheck size={16} /> Refund an order</h2>
          <p className="mt-1 text-xs font-medium text-ink/70">Needs a reason and manager approval. You can never refund more than was paid. The original payment stays on record.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <select value={rf.orderId} onChange={(e) => setRf({ ...rf, orderId: e.target.value })} aria-label="Order to refund" className="field !rounded-xl !py-2 text-sm sm:col-span-2"><option value="">Choose an order</option>{refundable.map((o) => <option key={o.id} value={o.id}>{o.id} · #{o.tag} · paid GH₵{o.total.toFixed(2)}{o.refundedMinor ? ` (refunded ${g(o.refundedMinor)})` : ""}</option>)}</select>
            <Input value={rf.amount} onChange={(e) => setRf({ ...rf, amount: e.target.value.replace(/[^\d.]/g, "") })} inputMode="decimal" placeholder="Amount (empty = full)" aria-label="Refund amount" className="!rounded-xl !py-2 text-sm" />
            <Input type="password" value={rf.pin} onChange={(e) => setRf({ ...rf, pin: e.target.value })} placeholder="Manager PIN" aria-label="Refund manager PIN" className="!rounded-xl !py-2 text-sm" />
            <Input value={rf.reason} onChange={(e) => setRf({ ...rf, reason: e.target.value })} placeholder="Reason (required)" aria-label="Refund reason" className="!rounded-xl !py-2 text-sm sm:col-span-2" />
          </div>
          <Button size="sm" disabled={!rf.orderId} onClick={refund} className="mt-3">Refund</Button>
          {d.refunds.length > 0 && <ul className="mt-4 space-y-1 border-t-2 border-dashed border-ink/20 pt-3 text-xs font-semibold text-ink/75">{d.refunds.slice(0, 6).map((r) => <li key={r.id}>{r.creditNote} · {r.orderId} · {g(r.amountMinor)} · {r.reason}</li>)}</ul>}
        </section>

        <section className={`${card} xl:col-span-2`}>
          <h2 className="font-extrabold">Payment attempts</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-xs">
              <thead className="text-[10px] font-extrabold uppercase tracking-widest text-ink/70"><tr><th className="pb-2">Transaction</th><th>Method</th><th>Amount</th><th>Order</th><th>Status</th><th>Time</th></tr></thead>
              <tbody className="font-semibold">
                {d.payments.slice(0, 20).map((p) => (
                  <tr key={p.id} className="border-t border-ink/10"><td className="py-2">{p.providerTxnId}</td><td className="capitalize">{p.method}</td><td>{g(p.amountMinor)}</td><td>{p.orderId ?? "none"}</td><td><span className={`rounded-full border border-ink/30 px-2 py-0.5 text-[10px] font-extrabold ${PILL[p.status] ?? ""}`}>{p.status.replaceAll("_", " ")}</span></td><td>{new Date(p.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</td></tr>
                ))}
                {!d.payments.length && <tr><td colSpan={6} className="py-4 text-center text-ink/70">No payments yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>

        <section className={`${card} xl:col-span-2`}>
          <h2 className="font-extrabold">Audit trail</h2>
          <ul className="mt-3 space-y-1.5 text-xs font-semibold text-ink/75">
            {d.audit.slice(0, 14).map((a) => <li key={a.id}><span className="text-ink/70">{new Date(a.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span> · <b className="text-ink">{a.actor}</b> · {a.action}{a.subject ? ` · ${a.subject}` : ""}</li>)}
            {!d.audit.length && <li className="text-ink/70">No activity yet.</li>}
          </ul>
        </section>
        {session.laravel && <DisputesPanel orders={orders.filter((o) => o.paymentStatus !== "refunded").map((o) => ({ dbId: Number(String(o.id).replace(/^ORD-0*/, "")), code: String(o.id) }))} />}
      </div>
    </div>
  );
}
