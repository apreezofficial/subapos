"use client";
import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Check, Receipt } from "lucide-react";
import { play } from "@/lib/sounds";
import MfaPanel from "@/components/MfaPanel";
import { useSession } from "@/components/SessionProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";

type Tenant = { id: number; name: string; slug: string; type: string; city: string | null; plan_key: string; billing_cycle: string; status: string; accepting_orders: boolean; trial_ends_at: string | null; period_ends_at: string | null; suspended_reason: string | null; users: number; branches: number; orders_30d: number; sales_30d_minor: number };
type Plan = { id: number; key: string; name: string; description: string | null; price_monthly_minor: number | null; price_yearly_minor: number | null; max_branches: number | null; is_active: boolean };
type Invoice = { id: number; reference: string; plan_key: string; amount_minor: number; status: string; due_at: string | null; paid_at: string | null; period_end: string | null };
type Health = { database: boolean; outbox_backlog: number; open_payment_exceptions: number; tenants: Record<string, number>; overdue_invoices: number };

const field = "rounded-xl border border-ink/15 bg-white px-3 py-2 text-sm font-semibold outline-none focus:ring-4 focus:ring-forest/20";
const card = "rounded-2xl border border-ink/15 bg-white p-4";
const ghs = (minor: number) => `GH₵${(minor / 100).toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const STATUS_TONE: Record<string, string> = { active: "bg-forest/20", trial: "bg-sun/60", past_due: "bg-tangerine/40", suspended: "bg-blush", cancelled: "bg-ink/10" };

/** Geeks Global Solutions: every restaurant on the platform, its plan and subscription, billing and service health. Totals only, never customers or menus. */
export default function Platform() {
  const { user } = useSession();
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [health, setHealth] = useState<Health | null>(null);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [inv, setInv] = useState({ amount: "", due: "", end: "" });
  const [reason, setReason] = useState("");

  const load = useCallback(async () => {
    const qs = new URLSearchParams({ ...(q ? { search: q } : {}), ...(status ? { status } : {}) }).toString();
    const [t, p, h] = await Promise.all([fetch(`/api/platform/tenants${qs ? `?${qs}` : ""}`), fetch("/api/platform/plans"), fetch("/api/platform/health")]);
    const tj = await t.json().catch(() => ({}));
    if (!t.ok) { setErr(tj.error ?? "Could not load the tenants."); return; }
    setErr(""); setTenants(tj.data ?? []); setPlans((await p.json().catch(() => ({}))).data ?? []); setHealth(await h.json().catch(() => null));
  }, [q, status]);
  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t); }, [load]);

  async function call(url: string, method: string, body?: unknown, ok = "Saved.") {
    const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { play("error"); setErr(j.error ?? "That did not work."); setNote(""); return null; }
    play("pop"); setErr(""); setNote(ok); load();
    return j;
  }
  async function openTenant(id: number) {
    if (open === id) return setOpen(null);
    setOpen(id); setInvoices([]); setReason("");
    const j = await (await fetch(`/api/platform/tenants/${id}`)).json().catch(() => ({}));
    setInvoices(j.invoices ?? []);
  }
  async function refreshInvoices(id: number) { const j = await (await fetch(`/api/platform/tenants/${id}`)).json().catch(() => ({})); setInvoices(j.invoices ?? []); }

  // The console will not open without two-step sign-in. Until it is on, this is the only thing on the page.
  if (!user.mfaEnabled) {
    return (
      <div className="mx-auto max-w-xl p-4 sm:p-7">
        <h1 className="text-2xl font-extrabold tracking-tight">Turn on two-step sign-in</h1>
        <p className="mt-1 mb-4 text-sm font-medium text-ink/75">The platform console holds every restaurant&apos;s subscription, so it needs a second step. It takes a minute.</p>
        <MfaPanel required />
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-7">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Restaurants</h1>
      <p className="mt-1 max-w-2xl text-sm font-medium text-ink/75">Plans, subscriptions and billing. You see totals only: orders, customers and menus belong to each restaurant. Suspending stops new orders; paid orders, refunds and handover keep working.</p>

      {err && <p role="alert" className="mt-4 flex items-center gap-2 text-sm font-bold text-red-700"><AlertCircle size={16} /> {err}</p>}
      {note && !err && <p role="status" className="mt-4 flex items-center gap-2 text-sm font-bold text-forest"><Check size={16} /> {note}</p>}

      {health && (
        <section className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
          {([["Database", health.database ? "OK" : "Down"], ["Outbox backlog", health.outbox_backlog], ["Open payment exceptions", health.open_payment_exceptions], ["Overdue invoices", health.overdue_invoices], ["Restaurants", Object.values(health.tenants).reduce((a, b) => a + b, 0)]] as const).map(([k, v]) => (
            <Card key={k} className={card}><p className="text-xs font-bold text-ink/70">{k}</p><p className={`mt-1 text-2xl font-extrabold ${k === "Database" && v === "Down" ? "text-red-700" : ""}`}>{v}</p></Card>
          ))}
        </section>
      )}

      <div className="mt-5 flex flex-wrap gap-2">
        <input className={`${field} w-full sm:w-72`} placeholder="Search restaurants" aria-label="Search restaurants" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className={field} aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {["trial", "active", "past_due", "suspended", "cancelled"].map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
        </select>
      </div>

      <ul className="mt-4 space-y-3">
        {tenants.map((t) => (
          <li key={t.id} className={card}>
            <button onClick={() => openTenant(t.id)} className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 text-left" aria-expanded={open === t.id}>
              <span className="min-w-0 flex-1"><b className="text-base font-extrabold">{t.name}</b> <span className="text-xs font-semibold text-ink/70">{t.slug}{t.city ? ` · ${t.city}` : ""}</span></span>
              <span className={`rounded-full border border-ink/15 px-2.5 py-0.5 text-xs font-extrabold ${STATUS_TONE[t.status] ?? ""}`}>{t.status.replace("_", " ")}</span>
              <span className="text-sm font-bold capitalize">{t.plan_key}</span>
              <span className="text-xs font-semibold text-ink/70">{t.users} staff · {t.branches} branch{t.branches === 1 ? "" : "es"} · {t.orders_30d} orders · {ghs(t.sales_30d_minor)} (30 days)</span>
            </button>
            {t.status === "suspended" && <p className="mt-2 text-xs font-bold text-red-700">Suspended: {t.suspended_reason}</p>}

            {open === t.id && (
              <div className="mt-4 grid gap-4 border-t-2 border-dashed border-ink/20 pt-4 lg:grid-cols-2">
                <div className="space-y-3">
                  <h3 className="text-[11px] font-extrabold uppercase tracking-widest text-ink/70">Subscription</h3>
                  <div className="flex flex-wrap gap-2">
                    <select className={field} aria-label="Plan" value={t.plan_key} onChange={(e) => call(`/api/platform/tenants/${t.id}/subscription`, "PUT", { plan_key: e.target.value }, "Plan changed.")}>
                      {plans.filter((p) => p.is_active || p.key === t.plan_key).map((p) => <option key={p.key} value={p.key}>{p.name}</option>)}
                    </select>
                    <select className={field} aria-label="Billing cycle" value={t.billing_cycle} onChange={(e) => call(`/api/platform/tenants/${t.id}/subscription`, "PUT", { plan: e.target.value }, "Billing cycle changed.")}>
                      {["trial", "monthly", "yearly"].map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                    {t.status !== "suspended" && (
                      <select className={field} aria-label="Status" value={t.status} onChange={(e) => call(`/api/platform/tenants/${t.id}/subscription`, "PUT", { status: e.target.value }, "Status changed.")}>
                        {["trial", "active", "past_due", "cancelled"].map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
                      </select>
                    )}
                  </div>
                  <p className="text-xs font-semibold text-ink/70">{t.trial_ends_at ? `Trial ends ${new Date(t.trial_ends_at).toLocaleDateString()}. ` : ""}{t.period_ends_at ? `Paid until ${new Date(t.period_ends_at).toLocaleDateString()}. ` : ""}Taking orders: {t.accepting_orders ? "yes" : "no"}.</p>
                  {t.status === "suspended" ? (
                    <Button size="sm" onClick={() => call(`/api/platform/tenants/${t.id}/reactivate`, "POST", undefined, "Reactivated.")}>Reactivate</Button>
                  ) : (
                    <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (await call(`/api/platform/tenants/${t.id}/suspend`, "POST", { reason }, "Suspended. New orders are stopped.")) setReason(""); }}>
                      <input className={`${field} min-w-0 flex-1`} required placeholder="Reason for suspending" aria-label="Reason for suspending" value={reason} onChange={(e) => setReason(e.target.value)} />
                      <Button variant="outline" size="sm" className="shrink-0 !text-red-700">Suspend</Button>
                    </form>
                  )}
                </div>

                <div className="space-y-3">
                  <h3 className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-ink/70"><Receipt size={13} /> Invoices</h3>
                  <form className="flex flex-wrap gap-2" onSubmit={async (e) => { e.preventDefault(); const amount = Math.round(Number(inv.amount) * 100); if (await call(`/api/platform/tenants/${t.id}/invoices`, "POST", { amount_minor: amount, due_at: inv.due || null, period_end: inv.end || null }, "Invoice created.")) { setInv({ amount: "", due: "", end: "" }); refreshInvoices(t.id); } }}>
                    <input className={`${field} w-28`} required inputMode="decimal" placeholder="Amount GH₵" aria-label="Invoice amount" value={inv.amount} onChange={(e) => setInv({ ...inv, amount: e.target.value.replace(/[^\d.]/g, "") })} />
                    <Input className={field} type="date" aria-label="Due date" value={inv.due} onChange={(e) => setInv({ ...inv, due: e.target.value })} />
                    <Input className={field} type="date" aria-label="Period end" value={inv.end} onChange={(e) => setInv({ ...inv, end: e.target.value })} />
                    <Button size="sm">Create</Button>
                  </form>
                  <ul className="divide-y-2 divide-dashed divide-ink/15 text-sm">
                    {invoices.map((i) => (
                      <li key={i.id} className="flex flex-wrap items-center gap-2 py-2">
                        <span className="min-w-0 flex-1 font-bold">{i.reference} <span className="font-semibold text-ink/70">{ghs(i.amount_minor)}{i.due_at ? ` · due ${i.due_at.slice(0, 10)}` : ""}</span></span>
                        <span className="text-xs font-extrabold capitalize">{i.status}</span>
                        {i.status === "open" && <>
                          <Button size="sm" onClick={async () => { if (await call(`/api/platform/invoices/${i.id}/paid`, "POST", undefined, "Marked paid.")) refreshInvoices(t.id); }} className="!px-3 !text-[11px]">Mark paid</Button>
                          <Button variant="outline" size="sm" onClick={async () => { if (await call(`/api/platform/invoices/${i.id}/void`, "POST", undefined, "Invoice voided.")) refreshInvoices(t.id); }} className="!px-3 !text-[11px]">Void</Button>
                        </>}
                      </li>
                    ))}
                    {!invoices.length && <li className="py-2 text-xs font-semibold text-ink/70">No invoices yet.</li>}
                  </ul>
                </div>
              </div>
            )}
          </li>
        ))}
        {!tenants.length && !err && <li className="py-10 text-center text-sm font-semibold text-ink/70">No restaurants match.</li>}
      </ul>

      <section className={`${card} mt-6`}>
        <h2 className="font-extrabold">Plans</h2>
        <p className="mt-1 text-xs font-medium text-ink/70">Prices stay empty until the product owner approves them. Leave branches empty for no limit.</p>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          {plans.map((p) => (
            <form key={p.id} className="space-y-2 rounded-xl border border-ink/15 p-3" onSubmit={async (e) => {
              e.preventDefault(); const f = new FormData(e.currentTarget);
              const money = (k: string) => (String(f.get(k)).trim() === "" ? null : Math.round(Number(f.get(k)) * 100));
              await call(`/api/platform/plans/${p.id}`, "PUT", { price_monthly_minor: money("monthly"), price_yearly_minor: money("yearly"), max_branches: String(f.get("branches")).trim() === "" ? null : Number(f.get("branches")) }, `${p.name} saved.`);
            }}>
              <p className="font-extrabold">{p.name}</p><p className="text-xs font-medium text-ink/70">{p.description}</p>
              <label className="block text-xs font-bold">Monthly price GH₵<input name="monthly" inputMode="decimal" defaultValue={p.price_monthly_minor === null ? "" : p.price_monthly_minor / 100} className={`${field} mt-1 w-full`} /></label>
              <label className="block text-xs font-bold">Yearly price GH₵<input name="yearly" inputMode="decimal" defaultValue={p.price_yearly_minor === null ? "" : p.price_yearly_minor / 100} className={`${field} mt-1 w-full`} /></label>
              <label className="block text-xs font-bold">Branches allowed<input name="branches" inputMode="numeric" defaultValue={p.max_branches ?? ""} className={`${field} mt-1 w-full`} /></label>
              <Button size="sm">Save</Button>
            </form>
          ))}
        </div>
      </section>
    </div>
  );
}
