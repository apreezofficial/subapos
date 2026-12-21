"use client";
import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Check, Download } from "lucide-react";
import { play } from "@/lib/sounds";
import { api, ghs, toMinor } from "@/lib/api";
import { useSession } from "@/components/SessionProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";

type Cat = { id: number; name: string };
type Exp = { id: number; description: string; amount_minor: number; incurred_on: string; status: string; paid_at: string | null; paid_method: string | null; decision_note: string | null; attachment_url: string | null; category?: { name: string }; supplier?: { name: string } | null; created_by: number | null };
type Sum = { approved_minor: number; unpaid_minor: number; paid_minor: number; pending_count: number; cash_flow: { sales_minor: number; expenses_paid_minor: number; net_minor: number } };

const field = "rounded-xl border border-ink/15 bg-white px-3 py-2 text-sm font-semibold outline-none focus:ring-4 focus:ring-forest/20";
const card = "rounded-2xl border border-ink/15 bg-white p-4";
const TONE: Record<string, string> = { pending: "bg-sun/60", approved: "bg-forest/20", rejected: "bg-blush" };

/** Bills and running costs: record, approve, mark paid, and export for the accountant. */
export default function Expenses() {
  const role = useSession().user.role;
  const canDecide = role === "owner" || role === "manager";
  const canPay = role !== "stock";
  const [cats, setCats] = useState<Cat[]>([]);
  const [rows, setRows] = useState<Exp[]>([]);
  const [sum, setSum] = useState<Sum | null>(null);
  const [status, setStatus] = useState("");
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [f, setF] = useState({ category: "", description: "", amount: "", date: new Date().toISOString().slice(0, 10), link: "" });
  const [newCat, setNewCat] = useState("");
  const [reject, setReject] = useState<{ id: number; note: string } | null>(null);

  const load = useCallback(async () => {
    const [c, e, s] = await Promise.all([api("/api/x/expense-categories"), api(`/api/x/expenses${status ? `?status=${status}` : ""}`), api("/api/x/expenses/summary")]);
    if (!e.ok) { setErr(e.error); return; }
    setErr(""); setCats(c.data.data ?? []); setRows(e.data.data ?? []); setSum(s.ok ? s.data : null);
  }, [status]);
  useEffect(() => { const t = setTimeout(load, 0); return () => clearTimeout(t); }, [load]);

  const ok = (m: string) => { play("pop"); setErr(""); setNote(m); load(); };
  const no = (m: string) => { play("error"); setNote(""); setErr(m); };

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const r = await api("/api/x/expenses", "POST", { category_id: Number(f.category), description: f.description, amount_minor: toMinor(f.amount), incurred_on: f.date, attachment_url: f.link || null });
    if (!r.ok) return no(r.error);
    setF({ ...f, description: "", amount: "", link: "" }); ok(r.data.data.status === "pending" ? "Recorded. It waits for approval." : "Recorded and approved.");
  }
  async function addCat(e: React.FormEvent) { e.preventDefault(); const r = await api("/api/x/expense-categories", "POST", { name: newCat }); if (!r.ok) return no(r.error); setNewCat(""); ok("Category added."); }
  async function decide(id: number, decision: "approved" | "rejected", n?: string) { const r = await api(`/api/x/expenses/${id}/decision`, "POST", { decision, note: n }); if (!r.ok) return no(r.error); setReject(null); ok(decision === "approved" ? "Approved." : "Rejected."); }
  async function pay(id: number, method: string) { const r = await api(`/api/x/expenses/${id}/pay`, "POST", { method }); if (!r.ok) return no(r.error); ok("Marked paid."); }

  return (
    <div className="p-4 sm:p-7">
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto"><h1 className="text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">Expenses</h1><p className="mt-1 text-sm font-medium text-ink/75">Record a bill, get it approved, mark it paid. Only the owner or a manager approves.</p></div>
        {role !== "stock" && <Button variant="outline" size="sm" onClick={() => window.location.assign("/api/x/expenses/export")}><Download size={14} /> Export CSV</Button>}
      </div>

      {err && <p role="alert" className="mt-4 flex items-center gap-2 text-sm font-bold text-red-700"><AlertCircle size={16} /> {err}</p>}
      {note && !err && <p role="status" className="mt-4 flex items-center gap-2 text-sm font-bold text-forest"><Check size={16} /> {note}</p>}

      {sum && (
        <section className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
          {([["Approved this month", ghs(sum.approved_minor)], ["Still to pay", ghs(sum.unpaid_minor)], ["Paid this month", ghs(sum.paid_minor)], ["Cash flow", ghs(sum.cash_flow.net_minor)], ["Waiting approval", String(sum.pending_count)]] as const).map(([k, v]) => <Card key={k} className={card}><p className="text-xs font-bold text-ink/70">{k}</p><p className="mt-1 text-xl font-semibold">{v}</p></Card>)}
        </section>
      )}

      <form onSubmit={add} className={`${card} mt-5 grid gap-2 sm:grid-cols-2 xl:grid-cols-5`}>
        <select className={field} required aria-label="Category" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}><option value="">Category</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <input className={`${field} xl:col-span-2`} required placeholder="What was it for?" aria-label="Description" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        <Input className={field} required inputMode="decimal" placeholder="Amount GH₵" aria-label="Amount" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value.replace(/[^\d.]/g, "") })} />
        <Input className={field} required type="date" aria-label="Date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
        <input className={`${field} sm:col-span-2 xl:col-span-4`} type="url" placeholder="Link to the receipt (optional)" aria-label="Receipt link" value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} />
        <Button size="sm"  disabled={!f.category || !Number(f.amount)}>Record expense</Button>
      </form>
      {role !== "stock" && <form onSubmit={addCat} className="mt-3 flex max-w-sm gap-2"><input className={`${field} min-w-0 flex-1`} placeholder="New category" aria-label="New category" value={newCat} onChange={(e) => setNewCat(e.target.value)} required /><Button variant="outline" size="sm" className="shrink-0">Add category</Button></form>}

      <div className="mt-5"><select className={field} aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All</option><option value="pending">Waiting approval</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select></div>

      <ul className="mt-3 space-y-3">
        {rows.map((x) => (
          <li key={x.id} className={card}>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="min-w-0 flex-1"><b>{x.description}</b> <span className="text-xs font-semibold text-ink/70">{x.category?.name} · {x.incurred_on.slice(0, 10)}{x.supplier ? ` · ${x.supplier.name}` : ""}</span></span>
              <b className="text-lg">{ghs(x.amount_minor)}</b>
              <span className={`rounded-full border border-ink/15 px-2.5 py-0.5 text-xs font-semibold capitalize ${TONE[x.status] ?? ""}`}>{x.status}</span>
              {x.paid_at && <span className="text-xs font-semibold text-forest">Paid ({x.paid_method})</span>}
            </div>
            {x.decision_note && <p className="mt-1 text-xs font-semibold text-ink/70">Note: {x.decision_note}</p>}
            {x.attachment_url && <a href={x.attachment_url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-xs font-bold text-forest underline">Receipt</a>}
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {x.status === "pending" && canDecide && (reject?.id === x.id ? (
                <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); decide(x.id, "rejected", reject.note); }}>
                  <input className={`${field} !py-1.5`} required placeholder="Why?" aria-label="Reason for rejecting" value={reject.note} onChange={(e) => setReject({ id: x.id, note: e.target.value })} /><Button variant="outline" size="sm">Reject</Button>
                </form>
              ) : <><Button size="sm" onClick={() => decide(x.id, "approved")}>Approve</Button><Button variant="outline" size="sm" onClick={() => setReject({ id: x.id, note: "" })}>Reject</Button></>)}
              {x.status === "approved" && !x.paid_at && canPay && ["cash", "momo", "bank", "card"].map((m) => <Button variant="outline" size="sm" key={m} onClick={() => pay(x.id, m)} className="!px-3 !text-xs">Paid by {m}</Button>)}
            </div>
          </li>
        ))}
        {!rows.length && !err && <li className="py-8 text-center text-sm font-semibold text-ink/70">No expenses here yet.</li>}
      </ul>
    </div>
  );
}
