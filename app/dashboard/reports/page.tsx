"use client";
import { useCallback, useEffect, useState } from "react";
import { AlertCircle, ArrowDownToLine, ArrowUpFromLine, Printer, RefreshCw, ShieldCheck, Wallet } from "lucide-react";
import { play } from "@/lib/sounds";
import { useSession } from "@/components/SessionProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Shift = { id: string; openedAt: number; floatMinor: number; cashSalesMinor: number; expectedMinor: number; moves: { type: "in" | "out"; amountMinor: number; reason: string; at: number }[] };
type Closed = { id: string; openedAt: number; closedAt: number; floatMinor: number; countedMinor: number; varianceMinor: number };
type X = {
  generatedAt: number; since: number; shiftId: string | null; grossMinor: number; discountsMinor: number; refundsMinor: number; taxMinor: number; taxNote: string; netMinor: number;
  byMethodMinor: Record<string, number>; transactions: number; drawer: { floatMinor: number; cashSalesMinor: number; expectedMinor: number; moves: Shift["moves"] } | null;
};
const g = (m: number) => `GH₵${(m / 100).toFixed(2)}`;
const toMinor = (v: string) => Math.round(Number(v) * 100);

export default function Reports() {
  const readOnly = useSession().user.role === "accountant"; // the accountant reads the numbers; opening and closing the till is not theirs
  const [shift, setShift] = useState<Shift | null>(null);
  const [history, setHistory] = useState<Closed[]>([]);
  const [x, setX] = useState<X | null>(null);
  const [err, setErr] = useState("");
  const [f, setF] = useState({ float: "", moveType: "in" as "in" | "out", amount: "", reason: "", counted: "", pin: "" });

  const load = useCallback(async () => {
    const [s, r] = await Promise.all([fetch("/api/shift").then((r) => r.json()), fetch("/api/reports/x").then((r) => r.json())]);
    setShift(s.shift); setHistory(s.history ?? []); setX(r);
  }, []);
  useEffect(() => { const t = setTimeout(load, 0); return () => clearTimeout(t); }, [load]);

  async function act(body: Record<string, unknown>, ok: string) {
    setErr("");
    const r = await fetch("/api/shift", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json();
    if (!r.ok) { play("error"); setErr(d.error); return; }
    play("success"); setF((p) => ({ ...p, float: "", amount: "", reason: "", counted: "", pin: "" })); void ok; load();
  }

  const card = "nb bg-white p-5 !rounded-2xl"; // soft card from the shared theme
  const row = (l: string, v: string, strong = false) => <div className={`flex justify-between py-1 text-sm ${strong ? "font-extrabold" : "font-semibold text-ink/70"}`}><span>{l}</span><span>{v}</span></div>;

  return (
    <div className="p-4 sm:p-7">
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <div className="mr-auto"><h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Cash drawer &amp; daily sales</h1><p className="mt-1 max-w-2xl text-sm font-medium text-ink/75">A shift is one work session at the till: from when you start to when you finish. Start the drawer with some cash in it, take cash during the shift, and count it again at the end.</p></div>
        <Button variant="outline" size="sm" onClick={load}><RefreshCw size={14} /> Refresh</Button>
        <Button size="sm" onClick={() => window.print()}><Printer size={14} /> Print daily sales summary</Button>
      </div>
      {err && <p className="pop mt-4 flex items-center gap-2 rounded-xl border border-ink/15 bg-blush px-3 py-2 text-sm font-bold print:hidden"><AlertCircle size={15} /> {err}</p>}

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section id="shift" className={`${card} print:hidden ${readOnly ? "hidden" : ""}`}>
          <h2 className="flex items-center gap-2 font-extrabold"><Wallet size={17} /> Cash drawer</h2>
          <p className="mt-1 text-sm font-medium text-ink/75">Money in the till for your shift.</p>
          {!shift ? (
            <div className="mt-3">
              <p className="text-sm font-medium text-ink/75">No shift is open, so cash sales are switched off. Count the drawer and enter the opening float.</p>
              <div className="mt-3 flex gap-2">
                <Input value={f.float} onChange={(e) => setF({ ...f, float: e.target.value.replace(/[^\d.]/g, "") })} inputMode="decimal" placeholder="Cash at the start (GH₵)" aria-label="Cash at the start" className="!rounded-xl !py-2.5 text-sm" />
                <Button size="sm" onClick={() => act({ action: "open", floatMinor: toMinor(f.float || "0") }, "open")}>Start the cash drawer</Button>
              </div>
            </div>
          ) : (
            <div className="mt-3">
              <p className="text-xs font-semibold text-ink/70">{shift.id} · opened {new Date(shift.openedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</p>
              <div className="mt-2">{row("Cash at the start", g(shift.floatMinor))}{row("Cash sales", g(shift.cashSalesMinor))}{row("Expected in drawer", g(shift.expectedMinor), true)}</div>

              <h3 className="mt-4 text-[11px] font-extrabold uppercase tracking-widest text-ink/70">Cash added or taken out</h3>
              <div className="mt-2 grid grid-cols-[auto_1fr_1fr_auto] gap-2">
                <div className="grid grid-cols-2 gap-0.5 rounded-xl bg-cream p-0.5 ring-1 ring-ink/30">
                  {(["in", "out"] as const).map((k) => <button key={k} onClick={() => setF({ ...f, moveType: k })} aria-label={`Cash ${k}`} className={`flex items-center justify-center rounded-lg px-2 ${f.moveType === k ? "bg-ink text-white" : ""}`}>{k === "in" ? <ArrowDownToLine size={14} /> : <ArrowUpFromLine size={14} />}</button>)}
                </div>
                <Input value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value.replace(/[^\d.]/g, "") })} inputMode="decimal" placeholder="Amount" aria-label="Cash movement amount" className="!rounded-xl !py-2 text-sm" />
                <Input value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} placeholder="Reason" aria-label="Cash movement reason" className="!rounded-xl !py-2 text-sm" />
                <Button size="sm" variant="outline" onClick={() => act({ action: "movement", type: f.moveType, amountMinor: toMinor(f.amount || "0"), reason: f.reason }, "move")}>Add</Button>
              </div>
              {shift.moves.length > 0 && <ul className="mt-2 space-y-0.5 text-xs font-semibold text-ink/75">{shift.moves.map((m, i) => <li key={i}>{m.type === "in" ? "+" : "−"} {g(m.amountMinor)} · {m.reason}</li>)}</ul>}

              <h3 className="mt-5 text-[11px] font-extrabold uppercase tracking-widest text-ink/70">Close the cash drawer (manager)</h3>
              <div className="mt-2 grid grid-cols-[1fr_1fr_auto] gap-2">
                <Input value={f.counted} onChange={(e) => setF({ ...f, counted: e.target.value.replace(/[^\d.]/g, "") })} inputMode="decimal" placeholder="Counted cash" aria-label="Counted cash" className="!rounded-xl !py-2 text-sm" />
                <Input type="password" value={f.pin} onChange={(e) => setF({ ...f, pin: e.target.value })} placeholder="Manager PIN" aria-label="Manager PIN" className="!rounded-xl !py-2 text-sm" />
                <Button size="sm" variant="secondary" onClick={() => act({ action: "close", countedMinor: toMinor(f.counted || "0"), pin: f.pin }, "close")} ><ShieldCheck size={13} /> Close</Button>
              </div>
            </div>
          )}
          {history.length > 0 && (
            <div className="mt-5 border-t-2 border-dashed border-ink/20 pt-3">
              <h3 className="text-[11px] font-extrabold uppercase tracking-widest text-ink/70">Recent shifts</h3>
              <ul className="mt-2 space-y-1 text-xs font-semibold text-ink/75">{history.map((h) => <li key={h.id}>{h.id} · counted {g(h.countedMinor)} · variance <b className={h.varianceMinor === 0 ? "text-forest" : "text-red-600"}>{h.varianceMinor >= 0 ? "+" : "−"}{g(Math.abs(h.varianceMinor))}</b></li>)}</ul>
            </div>
          )}
        </section>

        <section className={card} aria-label="daily sales summary">
          <h2 className="font-extrabold">daily sales summary <span className="ml-1 rounded-full bg-butter px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider">snapshot · shift stays open</span></h2>
          {x && (
            <>
              <p className="mt-1 text-xs font-semibold text-ink/70">{x.shiftId ?? "Today (no shift open)"} · since {new Date(x.since).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · generated {new Date(x.generatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</p>
              <div className="mt-3">
                {row("Gross sales", g(x.grossMinor))}{row("Discounts & points", `− ${g(x.discountsMinor)}`)}{row("Refunds", `− ${g(x.refundsMinor)}`)}{row(`Tax (${x.taxNote})`, g(x.taxMinor))}
                <div className="my-2 border-t-2 border-dashed border-ink/20" />{row("Net sales", g(x.netMinor), true)}{row("Transactions", String(x.transactions))}
              </div>
              <h3 className="mt-4 text-[11px] font-extrabold uppercase tracking-widest text-ink/70">By payment method (net of refunds)</h3>
              <div className="mt-1">{row("Cash", g(x.byMethodMinor.cash))}{row("Mobile money", g(x.byMethodMinor.momo))}{row("Card", g(x.byMethodMinor.card))}</div>
              {x.drawer && (<><h3 className="mt-4 text-[11px] font-extrabold uppercase tracking-widest text-ink/70">Drawer</h3><div className="mt-1">{row("Float", g(x.drawer.floatMinor))}{row("Cash sales", g(x.drawer.cashSalesMinor))}{row("Cash in/out", g(x.drawer.moves.reduce((n, m) => n + (m.type === "in" ? m.amountMinor : -m.amountMinor), 0)))}{row("Expected drawer", g(x.drawer.expectedMinor), true)}</div></>)}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
