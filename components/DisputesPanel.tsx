"use client";
import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Scale } from "lucide-react";
import { play } from "@/lib/sounds";
import { api, ghs } from "@/lib/api";
import { useSession } from "@/components/SessionProvider";
import { Button } from "@/components/ui/button";

type Dispute = { id: number; status: string; reason: string | null; amount_minor: number; source: string; evidence: string | null; due_at: string | null; resolution_note: string | null; order?: { id: number; code: string } | null };
type OrderOpt = { dbId: number; code: string };

const field = "rounded-xl border border-ink/15 bg-white px-3 py-2 text-sm font-semibold outline-none focus:ring-4 focus:ring-forest/20";
const TONE: Record<string, string> = { open: "bg-blush", evidence_submitted: "bg-sun/60", won: "bg-forest/20", lost: "bg-ink/10" };

/** Customer payment disputes. They are kept apart from the order and the payment, so history is never rewritten. */
export default function DisputesPanel({ orders }: { orders: OrderOpt[] }) {
  const role = useSession().user.role;
  const canResolve = role === "owner" || role === "manager";
  const [rows, setRows] = useState<Dispute[]>([]);
  const [err, setErr] = useState("");
  const [f, setF] = useState({ order: "", reason: "" });
  const [ev, setEv] = useState<Record<number, string>>({});

  const load = useCallback(async () => { const r = await api("/api/x/disputes"); if (!r.ok) { setErr(r.error); return; } setErr(""); setRows(r.data.data ?? []); }, []);
  useEffect(() => { const t = setTimeout(load, 0); return () => clearTimeout(t); }, [load]);

  async function call(url: string, body: unknown) { const r = await api(url, "POST", body); if (!r.ok) { play("error"); setErr(r.error); return false; } play("pop"); setErr(""); load(); return true; }

  return (
    <section className="rounded-2xl border border-ink/15 bg-white p-4 xl:col-span-2">
      <h2 className="flex items-center gap-2 font-extrabold"><Scale size={16} /> Customer payment disputes</h2>
      <p className="mt-1 text-xs font-medium text-ink/70">When a customer disputes a payment with their bank or card network, record it here. The order and payment stay exactly as they were; only the dispute and its outcome are added.</p>
      {err && <p role="alert" className="mt-2 flex items-center gap-2 text-sm font-bold text-red-700"><AlertCircle size={15} /> {err}</p>}
      <form className="mt-3 flex flex-wrap gap-2" onSubmit={async (e) => { e.preventDefault(); if (await call("/api/x/disputes", { order_id: Number(f.order), reason: f.reason })) setF({ order: "", reason: "" }); }}>
        <select className={field} required aria-label="Order" value={f.order} onChange={(e) => setF({ ...f, order: e.target.value })}><option value="">Order</option>{orders.map((o) => <option key={o.dbId} value={o.dbId}>{o.code}</option>)}</select>
        <input className={`${field} min-w-0 flex-1`} required placeholder="What the customer says" aria-label="Reason" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} />
        <Button variant="outline" size="sm">Record dispute</Button>
      </form>
      <ul className="mt-3 space-y-3">
        {rows.map((d) => (
          <li key={d.id} className="rounded-xl border border-ink/15/20 p-3 text-sm">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><b>{d.order?.code ?? "Order"}</b><span>{ghs(d.amount_minor)}</span><span className="min-w-0 flex-1 text-xs font-semibold text-ink/75">{d.reason}{d.source === "paystack" ? " (from Paystack)" : ""}{d.due_at ? ` · reply by ${new Date(d.due_at).toLocaleDateString()}` : ""}</span><span className={`rounded-full border border-ink/15 px-2.5 py-0.5 text-xs font-extrabold ${TONE[d.status] ?? ""}`}>{d.status.replace("_", " ")}</span></div>
            {d.evidence && <p className="mt-2 whitespace-pre-line rounded-lg bg-cream p-2 text-xs font-medium">{d.evidence}</p>}
            {d.resolution_note && <p className="mt-1 text-xs font-semibold text-ink/75">Outcome: {d.resolution_note}</p>}
            {["open", "evidence_submitted"].includes(d.status) && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input className={`${field} min-w-0 flex-1 !py-1.5`} placeholder="Add evidence (collected with code, receipt, messages…)" aria-label="Evidence" value={ev[d.id] ?? ""} onChange={(e) => setEv({ ...ev, [d.id]: e.target.value })} />
                <Button variant="outline" size="sm" disabled={!ev[d.id]} onClick={async () => { if (await call(`/api/x/disputes/${d.id}/evidence`, { evidence: ev[d.id] })) setEv({ ...ev, [d.id]: "" }); }}>Add</Button>
                {canResolve && <><Button size="sm" onClick={() => call(`/api/x/disputes/${d.id}/resolve`, { outcome: "won" })}>We won</Button><Button variant="outline" size="sm" onClick={() => call(`/api/x/disputes/${d.id}/resolve`, { outcome: "lost" })}>We lost</Button></>}
              </div>
            )}
          </li>
        ))}
        {!rows.length && !err && <li className="text-xs font-semibold text-ink/70">No disputes.</li>}
      </ul>
    </section>
  );
}
