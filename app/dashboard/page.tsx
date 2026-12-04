"use client";
/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, BellRing, Eye, EyeOff, Banknote, Bike, Check, CreditCard, Drumstick, LayoutGrid, Minus, Plus, Search, ShoppingBag, Smartphone, Soup, Store, Trash2, UtensilsCrossed, Utensils, Wheat, X } from "lucide-react";
import type { MenuItem, Order } from "@/lib/db";
import { ghs } from "@/lib/cart";
import { play } from "@/lib/sounds";
import ProductModal from "@/components/ProductModal";

const SLUG = "a-plus-restaurant";
const STORE_KEY = "subapos:pos-lines";
const HIDE_KEY = "subapos:hide-sales";
const CAT_ICON: Record<string, typeof Soup> = { All: LayoutGrid, Chicken: Drumstick, Noodles: Soup, Rice: Wheat, Local: UtensilsCrossed };
const TYPES = [["dine_in", "Dine-in", Utensils], ["takeaway", "Takeaway", ShoppingBag], ["delivery", "Delivery", Bike]] as const;
const PAY = [["cash", "Cash", Banknote], ["momo", "MoMo", Smartphone], ["card", "Card", CreditCard]] as const;
const TABLES = ["1", "2", "3", "4", "5", "6", "7", "8"];

/** One ticket line: a dish with its attached extras. Same dish + same extras merge. */
type Line = { itemId: string; qty: number; extras: string[] };
type Toast = { id: number; text: string; tone: "ok" | "bell" | "err" };
const sameExtras = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join();

export default function Terminal() {
  const [lines, setLines] = useState<Line[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [hideSales, setHideSales] = useState(false);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [cat, setCat] = useState("All");
  const [q, setQ] = useState("");
  const [type, setType] = useState<(typeof TYPES)[number][0]>("dine_in");
  const [table, setTable] = useState("4");
  const [pay, setPay] = useState("cash");
  const [note, setNote] = useState("");
  const [open, setOpen] = useState<MenuItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [toasts, setToasts] = useState<Toast[]>([]);
  const seen = useRef<{ ready: boolean; ids: Set<string>; status: Record<string, string> }>({ ready: false, ids: new Set(), status: {} });

  const toast = useCallback((text: string, tone: Toast["tone"] = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5200);
  }, []);

  // Restore an unfinished ticket after a refresh.
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- hydrate from localStorage after mount */
    try { setLines(JSON.parse(localStorage.getItem(STORE_KEY) ?? "[]")); } catch {}
    setHideSales(localStorage.getItem(HIDE_KEY) === "1");
    setLoaded(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);
  useEffect(() => { if (loaded) localStorage.setItem(STORE_KEY, JSON.stringify(lines)); }, [lines, loaded]);

  const loadOrders = useCallback(async () => {
    try {
      const d = await fetch(`/api/orders?store=${SLUG}`).then((r) => r.json());
      const list: Order[] = d.orders ?? [];
      setOrders(list);
      const s = seen.current;
      if (s.ready) {
        for (const o of list) {
          if (!s.ids.has(o.id) && o.customer.phone !== "in-store") { play("newOrder"); toast(`New online order ${o.id} from ${o.customer.name}`, "bell"); }
          if (s.status[o.id] && s.status[o.id] !== "ready" && o.status === "ready") { play("bell"); toast(`${o.id} is ready for ${o.customer.name}`, "bell"); }
        }
      }
      s.ids = new Set(list.map((o) => o.id));
      s.status = Object.fromEntries(list.map((o) => [o.id, o.status]));
      s.ready = true;
    } catch { /* offline: keep what we have */ }
  }, [toast]);

  useEffect(() => {
    fetch(`/api/store/${SLUG}`).then((r) => r.json()).then((d) => setMenu(d.menu ?? []));
    const first = setTimeout(loadOrders, 0);
    const t = setInterval(loadOrders, 4000);
    return () => { clearTimeout(first); clearInterval(t); };
  }, [loadOrders]);

  const byId = useMemo(() => new Map(menu.map((m) => [m.id, m])), [menu]);
  const dishes = menu.filter((m) => m.category !== "Extras");
  const extras = menu.filter((m) => m.category === "Extras");
  const cats = ["All", ...Array.from(new Set(dishes.map((m) => m.category)))];
  const shown = useMemo(() => dishes.filter((m) => (cat === "All" || m.category === cat) && m.name.toLowerCase().includes(q.toLowerCase())), [dishes, cat, q]);

  const priced = lines.flatMap((l) => {
    const item = byId.get(l.itemId);
    if (!item) return [];
    const ex = l.extras.map((id) => byId.get(id)).filter(Boolean) as MenuItem[];
    const unit = item.price + ex.reduce((s, e) => s + e.price, 0);
    return [{ ...l, item, ex, unit, total: unit * l.qty }];
  });
  const total = priced.reduce((s, l) => s + l.total, 0);
  const itemCount = priced.reduce((s, l) => s + l.qty, 0);
  const inCart = (id: string) => lines.filter((l) => l.itemId === id).reduce((s, l) => s + l.qty, 0);
  const toggleHide = () => setHideSales((h) => { localStorage.setItem(HIDE_KEY, h ? "0" : "1"); return !h; });
  const sales = orders.reduce((s, o) => s + o.total, 0);
  const active = orders.filter((o) => o.status !== "picked_up").length;

  const addLine = (itemId: string, qty = 1, ex: string[] = []) => {
    setError("");
    setLines((ls) => {
      const i = ls.findIndex((l) => l.itemId === itemId && sameExtras(l.extras, ex));
      if (i >= 0) return ls.map((l, k) => (k === i ? { ...l, qty: l.qty + qty } : l));
      return [...ls, { itemId, qty, extras: ex }];
    });
  };
  const bump = (idx: number, d: number) => {
    play(d > 0 ? "tick" : "remove");
    setLines((ls) => ls.flatMap((l, k) => (k !== idx ? [l] : l.qty + d <= 0 ? [] : [{ ...l, qty: l.qty + d }])));
  };
  const removeLine = (idx: number) => { play("remove"); setLines((ls) => ls.filter((_, k) => k !== idx)); };
  const clear = () => { play("remove"); setLines([]); setNote(""); setError(""); };

  async function send() {
    if (!priced.length) { play("error"); setError("Add at least one item first."); return; }
    setBusy(true);
    setError("");
    // The API prices from its own menu, so flatten dish + extras into plain lines.
    const totals: Record<string, number> = {};
    for (const l of priced) {
      totals[l.itemId] = (totals[l.itemId] ?? 0) + l.qty;
      for (const e of l.ex) totals[e.id] = (totals[e.id] ?? 0) + l.qty;
    }
    const label = type === "dine_in" ? `Table ${table}` : type === "takeaway" ? "Takeaway" : "Delivery";
    const extrasNote = priced.filter((l) => l.ex.length).map((l) => `${l.item.name}: ${l.ex.map((e) => `+${e.name}`).join(", ")}`).join("; ");
    play("whoosh");
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeSlug: SLUG, customer: { name: label, phone: "in-store" }, fulfilment: type === "delivery" ? "delivery" : "pickup",
          payment: pay === "cash" ? "pay_at_pickup" : pay, note: [label, extrasNote, note].filter(Boolean).join(" · "),
          lines: Object.entries(totals).map(([itemId, qty]) => ({ itemId, qty })),
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "Could not send the order");
      setTimeout(() => play("success"), 180);
      toast(`${d.order.id} sent to the kitchen (${ghs(d.order.total)})`, "ok");
      setLines([]); setNote("");
      loadOrders();
    } catch (e) {
      play("error");
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-full lg:h-full lg:grid-cols-[minmax(0,1fr)_400px]">
      {/* toasts */}
      <div className="pointer-events-none fixed right-4 top-4 z-50 flex w-[min(92vw,360px)] flex-col gap-2">
        {toasts.map((t) => (
          <div key={t.id} className={`pop pointer-events-auto flex items-start gap-2.5 rounded-2xl border-2 border-ink px-4 py-3 text-sm font-extrabold shadow-[4px_4px_0_#0b130f] ${t.tone === "err" ? "bg-blush" : t.tone === "bell" ? "bg-sun" : "bg-leaf"}`}>
            {t.tone === "bell" ? <BellRing size={16} className="mt-0.5 shrink-0" /> : t.tone === "err" ? <AlertCircle size={16} className="mt-0.5 shrink-0" /> : <Check size={16} strokeWidth={3} className="mt-0.5 shrink-0" />}
            <span className="flex-1">{t.text}</span>
            <button data-sound="off" aria-label="Dismiss" onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))}><X size={14} /></button>
          </div>
        ))}
      </div>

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
          <div className="nb bg-mint px-4 py-3 !rounded-2xl">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-bold text-ink/60">Today&apos;s sales</p>
              <button data-sound="toggle" onClick={toggleHide} aria-label={hideSales ? "Show sales" : "Hide sales"} title={hideSales ? "Show sales" : "Hide sales"} className="-mr-1 flex h-6 w-6 items-center justify-center rounded-full text-ink/55 transition hover:bg-white/70 hover:text-ink">
                {hideSales ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
            <p key={String(hideSales)} className="pop text-xl font-extrabold sm:text-2xl">{hideSales ? "GH₵ ••••" : ghs(sales)}</p>
          </div>
          {[["Orders", String(orders.length), "bg-lilac"], ["In kitchen", String(active), "bg-butter"]].map(([l, v, bg]) => (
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
            <div key={m.id} className="nb nb-lift group relative cursor-pointer overflow-hidden bg-white text-left !rounded-3xl" style={{ animation: `rise .5s ${Math.min(i, 8) * 0.04}s both` }} onClick={() => setOpen(m)}>
              <div className="relative overflow-hidden">
                <img src={m.image} alt={m.name} className="h-32 w-full object-cover transition duration-500 group-hover:scale-110 sm:h-40" />
                <span className="absolute left-2.5 top-2.5 rounded-full border-2 border-ink bg-white px-2.5 py-1 text-xs font-extrabold">{ghs(m.price)}</span>
                {inCart(m.id) > 0 && <span key={inCart(m.id)} className="pop absolute right-2.5 top-2.5 flex h-7 min-w-7 items-center justify-center rounded-full border-2 border-ink bg-forest px-1.5 text-xs font-extrabold text-white">×{inCart(m.id)}</span>}
              </div>
              <div className="flex items-center gap-2 p-3.5">
                <div className="min-w-0 flex-1"><p className="truncate font-extrabold">{m.name}</p><p className="truncate text-xs font-medium text-ink/55">{m.category} · tap for extras</p></div>
                <button data-sound="off" aria-label={`Quick add ${m.name}`} onClick={(e) => { e.stopPropagation(); addLine(m.id); play("add"); }} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-sun transition hover:rotate-90 active:scale-90"><Plus size={17} strokeWidth={3} /></button>
              </div>
            </div>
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
          <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto">
            {TABLES.map((t) => (
              <button key={t} onClick={() => setTable(t)} className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-ink text-sm font-extrabold transition ${table === t ? "bg-sun" : "bg-white"}`}>{t}</button>
            ))}
          </div>
        )}

        <div className="mt-4 min-h-[140px] flex-1 space-y-2.5 overflow-y-auto">
          {!priced.length && (
            <div className="flex h-full flex-col items-center justify-center py-8 text-center text-ink/35">
              <Store size={40} strokeWidth={1.5} />
              <p className="mt-3 text-sm font-bold">No items yet. Tap a dish, or the + for a quick add.</p>
            </div>
          )}
          {priced.map((l, idx) => (
            <div key={`${l.itemId}-${l.extras.join()}`} className="slide-in rounded-2xl border-2 border-ink bg-cream/60 p-2.5">
              <div className="flex items-center gap-3">
                {l.item.image ? <img src={l.item.image} alt="" className="h-12 w-12 rounded-xl object-cover" /> : <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-butter font-extrabold">+</span>}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-extrabold">{l.item.name}</p>
                  <p className="text-xs font-semibold text-ink/55">{ghs(l.unit)} each</p>
                </div>
                <p key={l.total} className="pop text-sm font-extrabold">{ghs(l.total)}</p>
              </div>
              {l.ex.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">{l.ex.map((e) => <span key={e.id} className="rounded-full border border-ink/30 bg-white px-2 py-0.5 text-[10px] font-bold">+ {e.name} · {ghs(e.price)}</span>)}</div>
              )}
              <div className="mt-2 flex items-center justify-between">
                <button data-sound="off" onClick={() => removeLine(idx)} className="flex items-center gap-1 text-[11px] font-bold text-ink/45 hover:text-ink"><Trash2 size={12} /> Remove</button>
                <div className="flex items-center gap-1.5">
                  <button data-sound="off" onClick={() => bump(idx, -1)} aria-label="One less" className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-ink bg-white transition active:scale-90"><Minus size={12} /></button>
                  <span className="w-5 text-center text-sm font-extrabold">{l.qty}</span>
                  <button data-sound="off" onClick={() => bump(idx, 1)} aria-label="One more" className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-ink bg-sun transition active:scale-90"><Plus size={12} /></button>
                </div>
              </div>
            </div>
          ))}
        </div>

        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note for the kitchen" className="field mt-3 !rounded-xl !py-2.5 text-sm" />

        <div className="mt-4 grid grid-cols-3 gap-1.5">
          {PAY.map(([id, label, Icon]) => (
            <button key={id} data-sound="toggle" onClick={() => setPay(id)} className={`flex items-center justify-center gap-1.5 rounded-xl border-2 border-ink px-2 py-2 text-xs font-extrabold transition ${pay === id ? "bg-forest text-white" : "bg-white"}`}>
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>

        <div className="mt-4 border-t-2 border-dashed border-ink/20 pt-4">
          <div className="flex justify-between text-sm font-semibold text-ink/60"><span>Subtotal</span><span>{ghs(total)}</span></div>
          <div className="mt-1 flex justify-between text-2xl font-extrabold"><span>Total</span><span key={total} className="pop">{ghs(total)}</span></div>
          {error && <p className="pop mt-3 flex items-center gap-2 rounded-xl border-2 border-ink bg-blush px-3 py-2 text-sm font-bold"><AlertCircle size={15} /> {error}</p>}
          <button data-sound="off" onClick={send} disabled={busy} className="btn btn-green mt-4 w-full !py-4">{busy ? "Sending…" : `Send to kitchen · ${ghs(total)}`}</button>
          {priced.length > 0 && <button data-sound="off" onClick={clear} className="mt-2 w-full text-center text-xs font-bold text-ink/50 hover:text-ink">Clear order</button>}
        </div>
      </aside>

      {open && <ProductModal item={open} extras={extras} brand="#0c513f" onClose={() => setOpen(null)} onAddLine={addLine} />}
    </div>
  );
}
