"use client";
import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Check } from "lucide-react";
import { play } from "@/lib/sounds";
import { api } from "@/lib/api";
import MfaPanel from "@/components/MfaPanel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import PageTextPanel from "@/components/PageTextPanel";

type Win = { open: string; close: string };
type Hours = Record<string, Win[] | Record<string, Win[]>>;
type Ordering = { spin_enabled?: boolean; orders_paused: boolean; opening_hours: Hours | null; timezone: string; prep_minutes: number; max_active_orders: number | null; reservations_enabled: boolean; reservation_lead_minutes: number; reservation_max_days: number; reservation_minutes: number; cancellation_policy: string | null; state: { open: boolean; reason: string | null }; open_now: boolean };
type Tax = { id: number; name: string; rate_bps: number; inclusive: boolean; effective_from: string; effective_to: string | null };

const field = "rounded-xl border border-ink/15 bg-white px-3 py-2 text-sm font-semibold outline-none focus:ring-4 focus:ring-forest/20";
const card = "rounded-2xl border border-ink/15 bg-white p-4";
const DAYS: [string, string][] = [["mon", "Monday"], ["tue", "Tuesday"], ["wed", "Wednesday"], ["thu", "Thursday"], ["fri", "Friday"], ["sat", "Saturday"], ["sun", "Sunday"]];
const WHY: Record<string, string> = { suspended: "Your account is suspended.", paused: "Online ordering is paused.", closed: "Outside opening hours.", busy: "The kitchen is at its busy limit." };

/** How and when customers can order, table bookings, tax and sign-in protection. */
export default function Settings() {
  const [o, setO] = useState<Ordering | null>(null);
  const [taxes, setTaxes] = useState<Tax[]>([]);
  const [weekly, setWeekly] = useState<Record<string, Win[]>>({});
  const [holidays, setHolidays] = useState<Record<string, Win[]>>({});
  const [useHours, setUseHours] = useState(false);
  const [hol, setHol] = useState({ date: "", from: "", to: "" });
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [tx, setTx] = useState({ name: "", rate: "", inclusive: "true", from: new Date().toISOString().slice(0, 10) });

  const load = useCallback(async () => {
    const [a, b] = await Promise.all([api("/api/x/ordering"), api("/api/x/tax-rules")]);
    if (!a.ok) { setErr(a.error); return; }
    setErr(""); setO(a.data); { const h = (a.data.opening_hours ?? {}) as Hours; setHolidays((h.holidays ?? {}) as Record<string, Win[]>); setWeekly(Object.fromEntries(DAYS.map(([k]) => [k, (h[k] ?? []) as Win[]]))); } setUseHours(!!a.data.opening_hours); setTaxes(b.data.data ?? []);
  }, []);
  useEffect(() => { const t = setTimeout(load, 0); return () => clearTimeout(t); }, [load]);

  const ok = (m: string) => { play("pop"); setErr(""); setNote(m); load(); };
  const no = (m: string) => { play("error"); setNote(""); setErr(m); };
  async function save(body: Record<string, unknown>, msg: string) { const r = await api("/api/x/ordering", "PUT", body); if (r.ok) ok(msg); else no(r.error); }
  const setDay = (d: string, w: Win[]) => setWeekly({ ...weekly, [d]: w });

  async function addTax(e: React.FormEvent) {
    e.preventDefault();
    const r = await api("/api/x/tax-rules", "POST", { name: tx.name, rate_bps: Math.round(Number(tx.rate) * 100), inclusive: tx.inclusive === "true", effective_from: tx.from });
    if (!r.ok) return no(r.error);
    setTx({ ...tx, name: "", rate: "" }); ok("Tax rule added.");
  }
  async function endTax(id: number) { const r = await api(`/api/x/tax-rules/${id}`, "PUT", { effective_to: new Date().toISOString().slice(0, 10) }); if (r.ok) ok("Rule ended today."); else no(r.error); }

  if (!o) return <div className="p-7">{err ? <p role="alert" className="flex items-center gap-2 text-sm font-bold text-red-700"><AlertCircle size={16} /> {err}</p> : <p className="font-semibold text-ink/70">Loading…</p>}</div>;

  return (
    <div className="p-4 sm:p-7">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Settings</h1>
      <p className="mt-1 max-w-xl text-sm font-medium text-ink/75">How online ordering, opening hours, tax, table bookings and the Spin-to-win game work.</p>
      {err && <p role="alert" className="mt-4 flex items-center gap-2 text-sm font-bold text-red-700"><AlertCircle size={16} /> {err}</p>}
      {note && !err && <p role="status" className="mt-4 flex items-center gap-2 text-sm font-bold text-forest"><Check size={16} /> {note}</p>}

      <section className={`${card} mt-5`}>
        <h2 className="font-extrabold">Online ordering</h2>
        <p className="mt-1 text-sm font-semibold">{o.state.open ? "Customers can order right now." : `Customers cannot order right now. ${WHY[o.state.reason ?? ""] ?? ""}`}</p>
        <p className="mt-1 text-xs font-medium text-ink/70">Staff at the terminal can still sell when online ordering is paused or closed.</p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" className="h-5 w-5" checked={o.orders_paused} onChange={(e) => save({ orders_paused: e.target.checked }, e.target.checked ? "Online ordering paused." : "Online ordering is back on.")} /> Pause online orders</label>
          <label className="flex items-center gap-2 text-sm font-bold">Preparation time <input className={`${field} w-20 !py-1.5`} inputMode="numeric" defaultValue={o.prep_minutes} onBlur={(e) => Number(e.target.value) !== o.prep_minutes && save({ prep_minutes: Number(e.target.value) }, "Saved.")} /> min</label>
          <label className="flex items-center gap-2 text-sm font-bold">Max orders at once <input className={`${field} w-20 !py-1.5`} inputMode="numeric" placeholder="none" defaultValue={o.max_active_orders ?? ""} onBlur={(e) => (e.target.value === "" ? null : Number(e.target.value)) !== o.max_active_orders && save({ max_active_orders: e.target.value === "" ? null : Number(e.target.value) }, "Saved.")} /> orders at once</label>
        </div>
      </section>

      <section className={`${card} mt-4`}>
        <h2 className="font-extrabold">Opening hours</h2>
        <label className="mt-2 flex items-center gap-2 text-sm font-bold"><input type="checkbox" className="h-5 w-5" checked={useHours} onChange={(e) => { setUseHours(e.target.checked); if (!e.target.checked) save({ opening_hours: null }, "Always open (no hours)."); }} /> Only take online orders during opening hours</label>
        {useHours && (
          <div className="mt-3 space-y-2">
            {DAYS.map(([k, label]) => {
              const w = weekly[k] ?? [];
              return (
                <div key={k} className="flex flex-wrap items-center gap-2">
                  <span className="w-24 text-sm font-bold">{label}</span>
                  {w.length === 0 && <span className="text-xs font-semibold text-ink/70">Closed</span>}
                  {w.map((x, i) => (
                    <span key={i} className="flex items-center gap-1"><input type="time" className={`${field} !py-1.5`} aria-label={`${label} opens`} value={x.open} onChange={(e) => setDay(k, w.map((y, j) => (j === i ? { ...y, open: e.target.value } : y)))} />–<input type="time" className={`${field} !py-1.5`} aria-label={`${label} closes`} value={x.close} onChange={(e) => setDay(k, w.map((y, j) => (j === i ? { ...y, close: e.target.value } : y)))} /><button type="button" aria-label="Remove" onClick={() => setDay(k, w.filter((_, j) => j !== i))} className="px-1 text-lg font-bold text-ink/70">×</button></span>
                  ))}
                  {w.length < 3 && <Button variant="outline" size="sm" type="button" onClick={() => setDay(k, [...w, { open: "09:00", close: "21:00" }])} className="!px-3 !text-[11px]">+ Add hours</Button>}
                </div>
              );
            })}
            <div className="border-t-2 border-dashed border-ink/20 pt-3">
              <p className="text-xs font-bold text-ink/75">Holidays and special days (replace that weekday)</p>
              {Object.entries(holidays).map(([d, w]) => (
                <p key={d} className="mt-1 flex items-center gap-2 text-sm font-semibold">{d}: {w.length ? w.map((x) => `${x.open}–${x.close}`).join(", ") : "closed all day"}<button type="button" onClick={() => { const h = { ...holidays }; delete h[d]; setHolidays(h); }} className="font-bold text-ink/70">remove</button></p>
              ))}
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input type="date" className={`${field} !py-1.5`} aria-label="Date" value={hol.date} onChange={(e) => setHol({ ...hol, date: e.target.value })} />
                <input type="time" className={`${field} !py-1.5`} aria-label="Opens (leave empty to close all day)" value={hol.from} onChange={(e) => setHol({ ...hol, from: e.target.value })} />
                <input type="time" className={`${field} !py-1.5`} aria-label="Closes" value={hol.to} onChange={(e) => setHol({ ...hol, to: e.target.value })} />
                <Button variant="outline" size="sm" type="button" disabled={!hol.date} onClick={() => { setHolidays({ ...holidays, [hol.date]: hol.from && hol.to ? [{ open: hol.from, close: hol.to }] : [] }); setHol({ date: "", from: "", to: "" }); }}>Add day</Button>
              </div>
            </div>
            <Button size="sm" type="button" onClick={() => save({ opening_hours: { ...weekly, holidays } }, "Opening hours saved.")}>Save opening hours</Button>
          </div>
        )}
      </section>

      <div className="mt-4"><PageTextPanel /></div>

      <section className={`${card} mt-4`}>
        <h2 className="font-extrabold">Spin-to-win game</h2>
        <p className="mt-1 text-xs font-medium text-ink/70">A reward wheel customers can spin after ordering. It is off until you turn it on. Prizes are set by the server and each one is used once.</p>
        <label className="mt-2 flex items-center gap-2 text-sm font-bold"><input type="checkbox" className="h-5 w-5" checked={!!o.spin_enabled} onChange={(e) => save({ spin_enabled: e.target.checked }, e.target.checked ? "Spin-to-win game is on your storefront now." : "Spin-to-win game is off.")} /> Show the Spin-to-win game on my storefront</label>
      </section>

      <section className={`${card} mt-4`}>
        <h2 className="font-extrabold">Table bookings</h2>
        <label className="mt-2 flex items-center gap-2 text-sm font-bold"><input type="checkbox" className="h-5 w-5" checked={o.reservations_enabled} onChange={(e) => save({ reservations_enabled: e.target.checked }, e.target.checked ? "Guests can now ask for a table." : "Table requests are off.")} /> Let guests ask for a table on your page</label>
        {o.reservations_enabled && (
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {([["reservation_lead_minutes", "At least this many minutes ahead", o.reservation_lead_minutes], ["reservation_max_days", "No more than this many days ahead", o.reservation_max_days], ["reservation_minutes", "Minutes a table is held", o.reservation_minutes]] as const).map(([k, label, v]) => (
              <label key={k} className="text-xs font-bold">{label}<input className={`${field} mt-1 w-full`} inputMode="numeric" defaultValue={v} onBlur={(e) => Number(e.target.value) !== v && save({ [k]: Number(e.target.value) }, "Saved.")} /></label>
            ))}
            <label className="text-xs font-bold sm:col-span-3">Cancellation policy shown to guests<textarea className={`${field} mt-1 w-full`} rows={2} maxLength={500} defaultValue={o.cancellation_policy ?? ""} onBlur={(e) => e.target.value !== (o.cancellation_policy ?? "") && save({ cancellation_policy: e.target.value || null }, "Saved.")} /></label>
          </div>
        )}
      </section>

      <section className={`${card} mt-4`}>
        <h2 className="font-extrabold">Tax</h2>
        <p className="mt-1 text-xs font-medium text-ink/70">Ask your accountant for the rates. &ldquo;Included&rdquo; means your menu prices already contain the tax; &ldquo;added&rdquo; puts it on top at checkout. Each order keeps the tax that applied on the day. To change a rate, end the old rule and add a new one.</p>
        <ul className="mt-3 divide-y-2 divide-dashed divide-ink/15 text-sm">
          {taxes.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center gap-x-3 py-2"><b>{t.name}</b><span>{(t.rate_bps / 100).toFixed(2)}% {t.inclusive ? "included" : "added"}</span><span className="text-xs font-semibold text-ink/70">from {t.effective_from.slice(0, 10)}{t.effective_to ? ` to ${t.effective_to.slice(0, 10)}` : ""}</span>{!t.effective_to && <Button variant="outline" size="sm" onClick={() => endTax(t.id)} className="ml-auto !px-3 !text-[11px]">End today</Button>}</li>
          ))}
          {!taxes.length && <li className="py-2 text-xs font-semibold text-ink/70">No tax rules. Orders carry no tax.</li>}
        </ul>
        <form onSubmit={addTax} className="mt-3 flex flex-wrap gap-2">
          <input className={`${field} w-32`} required placeholder="Name (VAT)" aria-label="Tax name" value={tx.name} onChange={(e) => setTx({ ...tx, name: e.target.value })} />
          <input className={`${field} w-24`} required inputMode="decimal" placeholder="Rate %" aria-label="Rate in percent" value={tx.rate} onChange={(e) => setTx({ ...tx, rate: e.target.value.replace(/[^\d.]/g, "") })} />
          <select className={field} aria-label="Included or added" value={tx.inclusive} onChange={(e) => setTx({ ...tx, inclusive: e.target.value })}><option value="true">Included in prices</option><option value="false">Added at checkout</option></select>
          <Input className={field} type="date" required aria-label="Starts on" value={tx.from} onChange={(e) => setTx({ ...tx, from: e.target.value })} />
          <Button size="sm">Add rule</Button>
        </form>
      </section>

      <div className="mt-4"><MfaPanel /></div>
    </div>
  );
}
