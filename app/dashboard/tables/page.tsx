"use client";
import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Users } from "lucide-react";
import type { TableRow, TableState } from "@/lib/db";
import { play } from "@/lib/sounds";

const STATES: { id: TableState; label: string; tone: string }[] = [
  { id: "available", label: "Available", tone: "bg-white" },
  { id: "reserved", label: "Reserved", tone: "bg-lilac" },
  { id: "occupied", label: "Occupied", tone: "bg-tangerine/70" },
  { id: "cleaning", label: "Cleaning", tone: "bg-sky" },
  { id: "unavailable", label: "Unavailable", tone: "bg-neutral-200" },
];

export default function Tables() {
  const [tables, setTables] = useState<TableRow[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [msg, setMsg] = useState("");

  const load = useCallback(() => fetch("/api/tables").then((r) => r.json()).then((d) => setTables(d.tables ?? [])).catch(() => {}), []);
  useEffect(() => {
    const first = setTimeout(load, 0);
    const t = setInterval(load, 3000);
    return () => { clearTimeout(first); clearInterval(t); };
  }, [load]);

  async function set(t: TableRow, state: TableState) {
    setMsg("");
    const r = await fetch(`/api/tables/${t.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ state, expectedVersion: t.version }) });
    if (r.status === 409) { play("error"); setMsg((await r.json()).error); }
    else play("pop");
    setSel(null); load();
  }

  const zones = [...new Set(tables.map((t) => t.zone))];
  const tone = (s: TableState) => STATES.find((x) => x.id === s)!.tone;

  return (
    <div className="p-4 sm:p-7">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Tables</h1>
      <p className="mt-1 max-w-xl text-sm font-medium text-ink/60">Floor plan with live table states. A table turns occupied when a dine-in order is paid, and moves to cleaning when the order is collected.</p>

      <div className="mt-4 flex flex-wrap gap-2">
        {STATES.map((s) => <span key={s.id} className={`flex items-center gap-1.5 rounded-full border-2 border-ink px-3 py-1 text-[11px] font-extrabold ${s.tone}`}>{s.label} · {tables.filter((t) => t.state === s.id).length}</span>)}
      </div>
      {msg && <p className="pop mt-4 flex items-center gap-2 rounded-xl border-2 border-ink bg-blush px-3 py-2 text-sm font-bold"><AlertCircle size={15} /> {msg}</p>}

      {zones.map((z) => (
        <section key={z} className="mt-7">
          <h2 className="mb-3 text-xs font-extrabold uppercase tracking-widest text-ink/45">{z}</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {tables.filter((t) => t.zone === z).map((t) => (
              <div key={t.id} className={`nb relative p-4 !rounded-2xl ${tone(t.state)}`}>
                <button onClick={() => setSel(sel === t.id ? null : t.id)} aria-label={`Table ${t.label}, ${t.state}`} className="block w-full text-left">
                  <p className="text-3xl font-extrabold leading-none">{t.label}</p>
                  <p className="mt-1 flex items-center gap-1 text-[11px] font-bold text-ink/60"><Users size={12} /> {t.capacity} seats</p>
                  <p className="mt-2 text-xs font-extrabold capitalize">{t.state}</p>
                </button>
                {sel === t.id && (
                  <div className="pop absolute left-2 right-2 top-full z-10 mt-1 grid gap-1 rounded-xl border-2 border-ink bg-white p-1.5 shadow-[3px_3px_0_#0b130f]">
                    {STATES.filter((s) => s.id !== t.state).map((s) => <button key={s.id} data-sound="off" onClick={() => set(t, s.id)} className={`rounded-lg px-2 py-1.5 text-left text-xs font-extrabold hover:brightness-95 ${s.tone}`}>{s.label}</button>)}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
