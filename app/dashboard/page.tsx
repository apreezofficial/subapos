"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useMemo, useState } from "react";
import { Minus, Plus, Search, Trash2, Check } from "lucide-react";
import type { MenuItem } from "@/lib/db";
import { ghs, useCart } from "@/lib/cart";
import ProductModal from "@/components/ProductModal";

const SLUG = "a-plus-restaurant";

export default function Terminal() {
  const { cart, addMany, add, remove, clear } = useCart(`pos-${SLUG}`);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [cat, setCat] = useState("All");
  const [q, setQ] = useState("");
  const [table, setTable] = useState("4");
  const [open, setOpen] = useState<MenuItem | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch(`/api/store/${SLUG}`).then((r) => r.json()).then((d) => setMenu(d.menu ?? []));
  }, []);

  const dishes = menu.filter((m) => m.category !== "Extras");
  const extras = menu.filter((m) => m.category === "Extras");
  const cats = ["All", ...Array.from(new Set(dishes.map((m) => m.category)))];
  const shown = useMemo(() => dishes.filter((m) => (cat === "All" || m.category === cat) && m.name.toLowerCase().includes(q.toLowerCase())), [dishes, cat, q]);
  const lines = menu.filter((m) => cart[m.id]).map((m) => ({ ...m, qty: cart[m.id] }));
  const total = lines.reduce((s, l) => s + l.price * l.qty, 0);

  async function send() {
    setBusy(true);
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        storeSlug: SLUG, customer: { name: `Table ${table}`, phone: "in-store" }, fulfilment: "pickup",
        payment: "pay_at_pickup", note: `Dine-in · Table ${table}`, lines: lines.map((l) => ({ itemId: l.id, qty: l.qty })),
      }),
    });
    const d = await res.json();
    setBusy(false);
    if (res.ok) {
      clear();
      setSent(d.order.id);
      setTimeout(() => setSent(null), 3500);
    }
  }

  return (
    <div className="grid h-full lg:grid-cols-[1fr_380px]">
      <section className="min-w-0 overflow-y-auto p-5 sm:p-8">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-widest text-sun">Terminal</p>
            <h1 className="text-3xl font-extrabold tracking-tight">New order</h1>
          </div>
          <div className="relative ml-auto w-full sm:w-72">
            <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search dishes" className="w-full rounded-full border border-white/10 bg-night-2 py-3 pl-11 pr-4 text-sm font-medium outline-none transition focus:border-sun" />
          </div>
        </div>
        <div className="no-scrollbar my-5 flex gap-2 overflow-x-auto">
          {cats.map((c) => (
            <button key={c} onClick={() => setCat(c)} className={`shrink-0 rounded-full px-5 py-2 text-sm font-bold transition ${cat === c ? "bg-sun text-ink" : "bg-night-2 text-white/70 hover:text-white"}`}>{c}</button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-3">
          {shown.map((m, i) => (
            <button key={m.id} onClick={() => setOpen(m)} className="group overflow-hidden rounded-3xl border border-white/10 bg-night-2 text-left transition duration-300 hover:-translate-y-1 hover:border-sun" style={{ animation: `rise .5s ${Math.min(i, 8) * 0.04}s both` }}>
              <div className="overflow-hidden"><img src={m.image} alt={m.name} className="h-32 w-full object-cover transition duration-500 group-hover:scale-110 sm:h-40" /></div>
              <div className="p-4">
                <p className="truncate font-extrabold">{m.name}</p>
                <div className="mt-2 flex items-center justify-between">
                  <span className="font-extrabold text-sun">{ghs(m.price)}</span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-ink transition group-hover:rotate-90"><Plus size={16} strokeWidth={3} /></span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      <aside className="flex min-h-[320px] flex-col border-t border-white/10 bg-night-2 p-6 lg:border-l lg:border-t-0">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-extrabold">Current order</h2>
          <label className="flex items-center gap-2 text-sm font-bold text-white/60">Table
            <input value={table} onChange={(e) => setTable(e.target.value)} className="w-14 rounded-xl border border-white/10 bg-night px-2 py-1.5 text-center text-white outline-none focus:border-sun" />
          </label>
        </div>
        <div className="mt-5 flex-1 space-y-3 overflow-y-auto">
          {!lines.length && <p className="py-10 text-center text-sm font-semibold text-white/35">Tap a dish to start an order.</p>}
          {lines.map((l) => (
            <div key={l.id} className="slide-in flex items-center gap-3 rounded-2xl bg-night p-3">
              {l.image ? <img src={l.image} alt="" className="h-12 w-12 rounded-xl object-cover" /> : <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/10 text-xs font-bold">+</span>}
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{l.name}</p><p className="text-xs font-semibold text-white/50">{ghs(l.price)}</p></div>
              <div className="flex items-center gap-2">
                <button onClick={() => remove(l.id)} className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 transition active:scale-90">{l.qty === 1 ? <Trash2 size={13} /> : <Minus size={13} />}</button>
                <span className="w-4 text-center text-sm font-extrabold">{l.qty}</span>
                <button onClick={() => add(l.id)} className="flex h-7 w-7 items-center justify-center rounded-full bg-sun text-ink transition active:scale-90"><Plus size={13} /></button>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-5 border-t border-dashed border-white/15 pt-5">
          <div className="flex justify-between text-sm font-semibold text-white/60"><span>Subtotal</span><span>{ghs(total)}</span></div>
          <div className="mt-2 flex justify-between text-2xl font-extrabold"><span>Total</span><span key={total} className="pop text-sun">{ghs(total)}</span></div>
          <button onClick={send} disabled={!lines.length || busy} className="btn btn-sun mt-5 w-full !py-4">{busy ? "Sending…" : "Send to kitchen"}</button>
        </div>
        {sent && <div className="pop mt-3 flex items-center gap-2 rounded-2xl bg-leaf px-4 py-3 text-sm font-extrabold text-ink"><Check size={16} strokeWidth={3} /> {sent} sent to the kitchen</div>}
      </aside>

      {open && <ProductModal item={open} extras={extras} brand="#0c513f" onClose={() => setOpen(null)} onAdd={addMany} />}
    </div>
  );
}
