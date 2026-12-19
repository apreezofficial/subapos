"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, Check, Minus, Plus, Search } from "lucide-react";
import { play } from "@/lib/sounds";

type Item = { id: string; name: string; category: string; stock: number | null; isAvailable: boolean };

/** Stock officer: see every dish's count and adjust it. Nothing else about a dish can be changed from here. */
export default function Stock() {
  const [items, setItems] = useState<Item[]>([]);
  const [q, setQ] = useState("");
  const [err, setErr] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<string>("");

  const load = useCallback(async () => {
    const r = await fetch("/api/menu");
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { setErr(d.error ?? "Could not load the stock list."); setLoaded(true); return; }
    setErr(""); setItems(d.products ?? []); setLoaded(true);
  }, []);
  useEffect(() => { const t = setTimeout(load, 0); return () => clearTimeout(t); }, [load]);

  async function save(it: Item, next: number) {
    if (!Number.isFinite(next) || next < 0) return;
    const r = await fetch(`/api/menu/${it.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ stock: Math.floor(next) }) });
    if (!r.ok) { play("error"); setErr((await r.json().catch(() => ({}))).error ?? "Could not save the count."); return; }
    play("pop"); setErr(""); setSaved(it.id); setTimeout(() => setSaved((s) => (s === it.id ? "" : s)), 1200);
    setDraft((d) => { const n = { ...d }; delete n[it.id]; return n; });
    load();
  }

  const shown = useMemo(() => items.filter((i) => i.name.toLowerCase().includes(q.toLowerCase())), [items, q]);

  return (
    <div className="p-4 sm:p-7">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Stock</h1>
      <p className="mt-1 max-w-xl text-sm font-medium text-ink/75">Count what is on the shelf. The number goes down when dishes are sold.</p>
      <p className="mt-1 max-w-xl text-sm font-medium text-ink/75">Count what is on the shelf and update it here. Every change is recorded with your name. Leave a count empty on the menu page if you do not track an item.</p>

      <label className="mt-5 flex max-w-sm items-center gap-2 rounded-xl border-2 border-ink bg-white px-3 py-2.5">
        <Search size={16} className="text-ink/70" />
        <span className="sr-only">Search items</span>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search items" className="w-full bg-transparent text-sm font-semibold outline-none" />
      </label>

      {err && <p role="alert" className="mt-4 flex items-center gap-2 text-sm font-bold text-red-700"><AlertCircle size={16} /> {err}</p>}
      {!loaded && <p className="mt-6 text-sm font-semibold text-ink/70">Loading…</p>}
      {loaded && !shown.length && !err && <p className="mt-6 text-sm font-semibold text-ink/70">No items match.</p>}

      <ul className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {shown.map((it) => {
          const low = it.stock !== null && it.stock <= 5;
          const val = draft[it.id] ?? (it.stock === null ? "" : String(it.stock));
          return (
            <li key={it.id} className="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-ink bg-white p-3">
              <div className="min-w-0 basis-full sm:basis-0 sm:flex-1">
                <p className="truncate font-extrabold">{it.name}</p>
                <p className="text-xs font-semibold text-ink/70">{it.category}{it.stock === null ? " · not tracked" : low ? " · low stock" : ""}</p>
              </div>
              <button type="button" aria-label={`Remove one ${it.name}`} onClick={() => save(it, (it.stock ?? 0) - 1)} disabled={!it.stock} className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-ink disabled:opacity-30"><Minus size={16} /></button>
              <input
                inputMode="numeric" aria-label={`${it.name} count`} value={val} placeholder="0"
                onChange={(e) => setDraft((d) => ({ ...d, [it.id]: e.target.value.replace(/\D/g, "") }))}
                onBlur={() => { if (draft[it.id] !== undefined && draft[it.id] !== "") save(it, Number(draft[it.id])); }}
                onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
                className={`w-16 rounded-lg border-2 px-2 py-1.5 text-center text-base font-extrabold outline-none ${low ? "border-red-600 text-red-700" : "border-ink"}`}
              />
              <button type="button" aria-label={`Add one ${it.name}`} onClick={() => save(it, (it.stock ?? 0) + 1)} className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-ink bg-tangerine text-white"><Plus size={16} /></button>
              <span className="ml-auto w-4 sm:ml-0">{saved === it.id && <Check size={16} className="text-forest" aria-label="Saved" />}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
