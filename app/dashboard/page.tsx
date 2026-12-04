"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useMemo, useState } from "react";
import { Banknote, Bike, Check, CreditCard, Drumstick, LayoutGrid, Minus, Plus, Search, ShoppingBag, Smartphone, Soup, Store, Trash2, UtensilsCrossed, Utensils, Wheat } from "lucide-react";
import type { MenuItem, Order } from "@/lib/db";
import { ghs, useCart } from "@/lib/cart";
import ProductModal from "@/components/ProductModal";

const SLUG = "a-plus-restaurant";
const CAT_ICON: Record<string, typeof Soup> = { All: LayoutGrid, Chicken: Drumstick, Noodles: Soup, Rice: Wheat, Local: UtensilsCrossed };
const TYPES = [["dine_in", "Dine-in", Utensils], ["takeaway", "Takeaway", ShoppingBag], ["delivery", "Delivery", Bike]] as const;
const PAY = [["cash", "Cash", Banknote], ["momo", "MoMo", Smartphone], ["card", "Card", CreditCard]] as const;
const TABLES = ["1", "2", "3", "4", "5", "6", "7", "8"];

export default function Terminal() {
  const { cart, addMany, add, remove, clear } = useCart(`pos-${SLUG}`);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [cat, setCat] = useState("All");
  const [q, setQ] = useState("");
  const [type, setType] = useState<(typeof TYPES)[number][0]>("dine_in");
  const [table, setTable] = useState("4");
  const [pay, setPay] = useState("cash");
  const [note, setNote] = useState("");
  const [open, setOpen] = useState<MenuItem | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadOrders = () => fetch(`/api/orders?store=${SLUG}`).then((r) => r.json()).then((d) => setOrders(d.orders ?? []));
  useEffect(() => {
    fetch(`/api/store/${SLUG}`).then((r) => r.json()).then((d) => setMenu(d.menu ?? []));
    loadOrders();
    const t = setInterval(loadOrders, 5000);
    return () => clearInterval(t);
  }, []);

  const dishes = menu.filter((m) => m.category !== "Extras");
  const extras = menu.filter((m) => m.category === "Extras");
  const cats = ["All", ...Array.from(new Set(dishes.map((m) => m.category)))];
  const shown = useMemo(() => dishes.filter((m) => (cat === "All" || m.category === cat) && m.name.toLowerCase().includes(q.toLowerCase())), [dishes, cat, q]);
  const lines = menu.filter((m) => cart[m.id]).map((m) => ({ ...m, qty: cart[m.id] }));
  const itemCount = lines.reduce((s, l) => s + l.qty, 0);
  const total = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const sales = orders.reduce((s, o) => s + o.total, 0);
  const active = orders.filter((o) => o.status !== "picked_up").length;

  async function send() {
    setBusy(true);
    const label = type === "dine_in" ? `Table ${table}` : type === "takeaway" ? "Takeaway" : "Delivery";
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        storeSlug: SLUG, customer: { name: label, phone: "in-store" }, fulfilment: type === "delivery" ? "delivery" : "pickup",
        payment: pay === "cash" ? "pay_at_pickup" : pay, note: [label, note].filter(Boolean).join(" · "),
        lines: lines.map((l) => ({ itemId: l.id, qty: l.qty })),
      }),
    });
    const d = await res.json();
    setBusy(false);
    if (res.ok) {
      clear();
      setNote("");
      setSent(d.order.id);
      loadOrders();
      setTimeout(() => setSent(null), 3500);
    }
  }

  return (
    <div className="grid min-h-full lg:h-full lg:grid-cols-[minmax(0,1fr)_400px]">
      {/* LEFT: menu */}
      <section className="min-w-0 p-4 sm:p-7 lg:overflow-y-auto">
        <div className="flex flex-wrap items-center gap-3">
          <div className="mr-auto">
            <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-widest text-forest"><span className="pulse-ring h-2 w-2 rounded-full bg-leaf" /> Terminal · online</p>
            <h1 className="text-3xl font-extrabold tracking-tight">New order</h1>
          </div>
          <div className="relative w-full sm:w-72">
            <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink/40" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search dishes" className="field !rounded-full !py-2.5 !pl-10" />
          </div>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3">
          {[["Today's sales", ghs(sales), "bg-mint"], ["Orders", String(orders.length), "bg-lilac"], ["In kitchen", String(active), "bg-butter"]].map(([l, v, bg]) => (
            <div key={l} className={`nb ${bg} px-4 py-3 !rounded-2xl`}>
              <p className="text-[11px] font-bold text-ink/60">{l}</p>
              <p className="text-xl font-extrabold sm:text-2xl">{v}</p>
            </div>
          ))}
        </div>

        <div className="no-scrollbar mt-6 flex gap-3 overflow-x-auto pb-1">
          {cats.map((c) => {
            const Icon = CAT_ICON[c] ?? UtensilsCrossed;
            const n = c === "All" ? dishes.length : dishes.filter((d) => d.category === c).length;
            return (
              <button key={c} onClick={() => setCat(c)} className={`flex shrink-0 items-center gap-3 rounded-2xl border-2 border-ink px-4 py-2.5 text-left transition hover:-translate-y-0.5 ${cat === c ? "bg-sun shadow-[3px_3px_0_#0b130f]" : "bg-white"}`}>
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/70 ring-2 ring-ink"><Icon size={17} /></span>
                <span><b className="block text-sm leading-tight">{c}</b><span className="text-[11px] font-semibold text-ink/55">{n} items</span></span>
              </button>
            );
          })}
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 xl:grid-cols-3">
          {shown.map((m, i) => (
            <button key={m.id} onClick={() => setOpen(m)} className="nb nb-lift group relative overflow-hidden bg-white text-left !rounded-3xl" style={{ animation: `rise .5s ${Math.min(i, 8) * 0.04}s both` }}>
              <div className="relative overflow-hidden">
                <img src={m.image} alt={m.name} className="h-32 w-full object-cover transition duration-500 group-hover:scale-110 sm:h-40" />
                <span className="absolute left-2.5 top-2.5 rounded-full border-2 border-ink bg-white px-2.5 py-1 text-xs font-extrabold">{ghs(m.price)}</span>
                {cart[m.id] ? <span className="pop absolute right-2.5 top-2.5 flex h-7 min-w-7 items-center justify-center rounded-full border-2 border-ink bg-forest px-1.5 text-xs font-extrabold text-white">×{cart[m.id]}</span> : null}
              </div>
              <div className="flex items-center gap-2 p-3.5">
                <div className="min-w-0 flex-1"><p className="truncate font-extrabold">{m.name}</p><p className="truncate text-xs font-medium text-ink/55">{m.category}</p></div>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-sun transition group-hover:rotate-90"><Plus size={17} strokeWidth={3} /></span>
              </div>
            </button>
          ))}
        </div>
        {!shown.length && menu.length > 0 && <p className="py-16 text-center font-semibold text-ink/50">No dishes match your search.</p>}
      </section>

      {/* RIGHT: ticket */}
      <aside className="flex flex-col border-t-2 border-ink bg-white p-5 sm:p-6 lg:min-h-0 lg:border-l-2 lg:border-t-0">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-extrabold">Current order</h2>
          <span className="rounded-full bg-butter px-3 py-1 text-xs font-extrabold">{itemCount} item{itemCount === 1 ? "" : "s"}</span>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-1.5 rounded-2xl bg-cream p-1.5">
          {TYPES.map(([id, label, Icon]) => (
            <button key={id} onClick={() => setType(id)} className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-extrabold transition ${type === id ? "border-2 border-ink bg-white shadow-[2px_2px_0_#0b130f]" : "border-2 border-transparent text-ink/55"}`}>
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>

        {type === "dine_in" && (
          <div className="mt-3 flex gap-1.5 overflow-x-auto no-scrollbar">
            {TABLES.map((t) => (
              <button key={t} onClick={() => setTable(t)} className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-ink text-sm font-extrabold transition ${table === t ? "bg-sun" : "bg-white"}`}>{t}</button>
            ))}
          </div>
        )}

        <div className="mt-4 min-h-[140px] flex-1 space-y-2.5 overflow-y-auto">
          {!lines.length && (
            <div className="flex h-full flex-col items-center justify-center py-8 text-center text-ink/35">
              <Store size={40} strokeWidth={1.5} />
              <p className="mt-3 text-sm font-bold">No items yet. Tap a dish to start.</p>
            </div>
          )}
          {lines.map((l) => (
            <div key={l.id} className="slide-in flex items-center gap-3 rounded-2xl border-2 border-ink bg-cream/60 p-2.5">
              {l.image ? <img src={l.image} alt="" className="h-12 w-12 rounded-xl object-cover" /> : <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-butter text-sm font-extrabold">+</span>}
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-extrabold">{l.name}</p><p className="text-xs font-semibold text-ink/55">{ghs(l.price)} each</p></div>
              <div className="flex items-center gap-1.5">
                <button onClick={() => remove(l.id)} aria-label="Remove one" className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-ink bg-white transition active:scale-90">{l.qty === 1 ? <Trash2 size={12} /> : <Minus size={12} />}</button>
                <span className="w-5 text-center text-sm font-extrabold">{l.qty}</span>
                <button onClick={() => add(l.id)} aria-label="Add one" className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-ink bg-sun transition active:scale-90"><Plus size={12} /></button>
              </div>
            </div>
          ))}
        </div>

        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note for the kitchen" className="field mt-3 !rounded-xl !py-2.5 text-sm" />

        <div className="mt-4 grid grid-cols-3 gap-1.5">
          {PAY.map(([id, label, Icon]) => (
            <button key={id} onClick={() => setPay(id)} className={`flex items-center justify-center gap-1.5 rounded-xl border-2 border-ink px-2 py-2 text-xs font-extrabold transition ${pay === id ? "bg-forest text-white" : "bg-white"}`}>
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>

        <div className="mt-4 border-t-2 border-dashed border-ink/20 pt-4">
          <div className="flex justify-between text-sm font-semibold text-ink/60"><span>Subtotal</span><span>{ghs(total)}</span></div>
          <div className="mt-1 flex justify-between text-2xl font-extrabold"><span>Total</span><span key={total} className="pop">{ghs(total)}</span></div>
          <button onClick={send} disabled={!lines.length || busy} className="btn btn-green mt-4 w-full !py-4">{busy ? "Sending…" : `Send to kitchen · ${ghs(total)}`}</button>
          {lines.length > 0 && <button onClick={clear} className="mt-2 w-full text-center text-xs font-bold text-ink/50 hover:text-ink">Clear order</button>}
        </div>
        {sent && <div className="pop mt-3 flex items-center gap-2 rounded-2xl border-2 border-ink bg-leaf px-4 py-3 text-sm font-extrabold"><Check size={16} strokeWidth={3} /> {sent} sent to the kitchen</div>}
      </aside>

      {open && <ProductModal item={open} extras={extras} brand="#0c513f" onClose={() => setOpen(null)} onAdd={addMany} />}
    </div>
  );
}
