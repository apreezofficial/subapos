"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { AlertCircle, BellRing, Eye, EyeOff, Banknote, Bike, Check, CreditCard, Drumstick, FlaskConical, LayoutGrid, Loader2, Minus, Percent, Plus, ScanBarcode, Search, ShieldCheck, ShoppingBag, Smartphone, Soup, Store, Trash2, UtensilsCrossed, Utensils, Wheat, Wallet, X } from "lucide-react";
import type { MenuItem, Order, TableRow } from "@/lib/db";
import { ghs } from "@/lib/cart";
import { play } from "@/lib/sounds";
import ProductModal from "@/components/ProductModal";
import BarcodeScanner from "@/components/BarcodeScanner";
import { useSession } from "@/components/SessionProvider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import SetupGuide from "@/components/SetupGuide";

const STORE_KEY = "pastapos:pos-lines";
const HIDE_KEY = "pastapos:hide-sales";
const COLS_KEY = "pastapos:pos-cols";
const COLS = [2, 3, 4, 5] as const;
const CAT_ICON: Record<string, typeof Soup> = { All: LayoutGrid, Chicken: Drumstick, Noodles: Soup, Rice: Wheat, Local: UtensilsCrossed };
const TYPES = [["dine_in", "Dine-in", Utensils], ["takeaway", "Takeaway", ShoppingBag], ["delivery", "Delivery", Bike]] as const;
const PAY = [["cash", "Cash", Banknote], ["momo", "MoMo", Smartphone], ["card", "Card", CreditCard]] as const;
const TABLE_TONE: Record<string, string> = { available: "bg-white", reserved: "bg-lilac", occupied: "bg-tangerine/70", cleaning: "bg-sky", unavailable: "bg-neutral-200 text-ink/70" };

/** Each extra has its own quantity, independent of the dish quantity. */
type Extra = { id: string; qty: number };
type Line = { itemId: string; qty: number; extras: Extra[] };
type Toast = { id: number; text: string; tone: "ok" | "bell" | "err" };
type Shift = { id: string; floatMinor: number; cashSalesMinor: number; expectedMinor: number } | null;
type Pending = { intentId: string; method: "momo" | "card"; totalMinor: number; status: string; txnId?: string; attempt?: string; msg?: string; checkoutUrl?: string };

export default function Terminal() {
  const session = useSession();
  const SLUG = session.business.slug;
  const [lines, setLines] = useState<Line[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [hideSales, setHideSales] = useState(false);
  const [cols, setCols] = useState<number | null>(null);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [tables, setTables] = useState<TableRow[]>([]);
  const [shift, setShift] = useState<Shift>(null);
  const [cat, setCat] = useState("All");
  const [q, setQ] = useState("");
  const [type, setType] = useState<(typeof TYPES)[number][0]>("dine_in");
  const [table, setTable] = useState("4");
  const [pay, setPay] = useState<"cash" | "momo" | "card">("cash");
  const [note, setNote] = useState("");
  const [tag, setTag] = useState("");
  const [scanning, setScanning] = useState(false);
  const [disc, setDisc] = useState({ on: false, type: "percent" as "percent" | "amount", value: "", reason: "" });
  const [approval, setApproval] = useState<{ pin: string; error: string } | null>(null);
  const [shiftForm, setShiftForm] = useState<string | null>(null);
  const [open, setOpen] = useState<MenuItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<Pending | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const seen = useRef<{ ready: boolean; ids: Set<string>; status: Record<string, string> }>({ ready: false, ids: new Set(), status: {} });

  const toast = useCallback((text: string, tone: Toast["tone"] = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5200);
  }, []);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- hydrate from localStorage after mount */
    try {
      const raw = JSON.parse(localStorage.getItem(STORE_KEY) ?? "[]") as { itemId: string; qty: number; extras: (string | Extra)[] }[];
      setLines(raw.map((l) => ({ ...l, extras: l.extras.map((e) => (typeof e === "string" ? { id: e, qty: l.qty } : e)) })));
    } catch {}
    setHideSales(localStorage.getItem(HIDE_KEY) === "1");
    const c = Number(localStorage.getItem(COLS_KEY));
    if (COLS.includes(c as (typeof COLS)[number])) setCols(c);
    setLoaded(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);
  useEffect(() => { if (loaded) localStorage.setItem(STORE_KEY, JSON.stringify(lines)); }, [lines, loaded]);

  const loadAll = useCallback(async () => {
    try {
      const [o, t, s] = await Promise.all([
        fetch(`/api/orders?store=${SLUG}`).then((r) => r.json()),
        fetch("/api/tables").then((r) => r.json()),
        fetch("/api/shift").then((r) => r.json()),
      ]);
      const list: Order[] = o.orders ?? [];
      setOrders(list); setTables(t.tables ?? []); setShift(s.shift ?? null);
      const sn = seen.current;
      if (sn.ready) {
        for (const x of list) {
          if (!sn.ids.has(x.id) && x.channel !== "pos") { play("newOrder"); toast(`New paid online order #${x.tag} from ${x.customer.name}`, "bell"); }
          if (sn.status[x.id] && sn.status[x.id] !== "ready" && x.status === "ready") { play("bell"); toast(`#${x.tag} is ready for ${x.customer.name}`, "bell"); }
        }
      }
      sn.ids = new Set(list.map((x) => x.id));
      sn.status = Object.fromEntries(list.map((x) => [x.id, x.status]));
      sn.ready = true;
    } catch { /* offline: keep what we have */ }
  }, [toast, SLUG]);

  useEffect(() => {
    fetch(`/api/store/${SLUG}`).then((r) => r.json()).then((d) => setMenu(d.menu ?? []));
    const first = setTimeout(loadAll, 0);
    const t = setInterval(loadAll, 4000);
    return () => { clearTimeout(first); clearInterval(t); };
  }, [loadAll, SLUG]);

  const byId = useMemo(() => new Map(menu.map((m) => [m.id, m])), [menu]);
  const dishes = menu.filter((m) => m.category !== "Extras");
  const extras = menu.filter((m) => m.category === "Extras");
  const cats = ["All", ...Array.from(new Set(dishes.map((m) => m.category)))];
  const shown = useMemo(() => dishes.filter((m) => (cat === "All" || m.category === cat) && m.name.toLowerCase().includes(q.toLowerCase())), [dishes, cat, q]);

  const priced = lines.flatMap((l, idx) => {
    const item = byId.get(l.itemId);
    if (!item) return [];
    const ex = l.extras.flatMap((e) => { const m = byId.get(e.id); return m ? [{ m, qty: e.qty }] : []; });
    return [{ idx, line: l, item, ex, total: item.price * l.qty + ex.reduce((s, e) => s + e.m.price * e.qty, 0) }];
  });
  const subtotal = priced.reduce((s, l) => s + l.total, 0);
  const discVal = Number(disc.value) || 0;
  const discAmt = disc.on && discVal > 0 ? Math.min(subtotal, disc.type === "percent" ? (subtotal * Math.min(discVal, 100)) / 100 : discVal) : 0;
  const total = subtotal - discAmt;
  const itemCount = priced.reduce((s, l) => s + l.line.qty, 0);
  const inCart = (id: string) => lines.filter((l) => l.itemId === id).reduce((s, l) => s + l.qty, 0);
  const sales = orders.reduce((s, o) => s + o.total - o.refundedMinor / 100, 0);
  const active = orders.filter((o) => o.status !== "picked_up").length;

  const pickCols = (n: number) => { setCols(n); localStorage.setItem(COLS_KEY, String(n)); };
  const toggleHide = () => setHideSales((h) => { localStorage.setItem(HIDE_KEY, h ? "0" : "1"); return !h; });

  const addLine = useCallback((itemId: string, qty = 1, extraIds: string[] = []) => {
    setError("");
    setLines((ls) => {
      if (!extraIds.length) {
        const i = ls.findIndex((l) => l.itemId === itemId && l.extras.length === 0);
        if (i >= 0) return ls.map((l, k) => (k === i ? { ...l, qty: l.qty + qty } : l));
      }
      return [...ls, { itemId, qty, extras: extraIds.map((id) => ({ id, qty })) }];
    });
  }, []);
  const bumpDish = (idx: number, d: number) => { play(d > 0 ? "tick" : "remove"); setLines((ls) => ls.flatMap((l, k) => (k !== idx ? [l] : l.qty + d <= 0 ? [] : [{ ...l, qty: l.qty + d }]))); };
  const bumpExtra = (idx: number, id: string, d: number) => { play(d > 0 ? "tick" : "remove"); setLines((ls) => ls.map((l, k) => (k !== idx ? l : { ...l, extras: l.extras.flatMap((e) => (e.id !== id ? [e] : e.qty + d <= 0 ? [] : [{ ...e, qty: e.qty + d }])) }))); };
  const removeLine = (idx: number) => { play("remove"); setLines((ls) => ls.filter((_, k) => k !== idx)); };
  const clear = () => { play("remove"); setLines([]); setNote(""); setTag(""); setError(""); setDisc({ on: false, type: "percent", value: "", reason: "" }); };

  /* ---- barcode: keyboard-wedge scanner (fast keystrokes + Enter) or typed into the scan box ---- */
  /** Looks the code up and adds the item. Known codes add, unknown ones are refused and never silently added. */
  const lookupCode = useCallback((raw: string): { ok: boolean; label: string } => {
    const code = raw.trim();
    const item = menu.find((m) => m.barcode === code);
    if (item) { addLine(item.id); play("add"); return { ok: true, label: `Added ${item.name}` }; }
    play("error");
    return { ok: false, label: `No item with barcode ${code}. Search by name instead.` };
  }, [menu, addLine]);
  const handleCode = useCallback((raw: string) => { // hardware scanners (they type the code fast, then Enter)
    if (!raw.trim()) return;
    const r = lookupCode(raw);
    toast(r.label, r.ok ? "ok" : "err");
  }, [lookupCode, toast]);
  const codeRef = useRef(handleCode);
  useEffect(() => { codeRef.current = handleCode; }, [handleCode]);
  useEffect(() => {
    let buf = "", last = 0;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || e.ctrlKey || e.metaKey) return;
      const now = performance.now();
      if (now - last > 80) buf = "";
      last = now;
      if (e.key === "Enter") { if (buf.length >= 6) codeRef.current(buf); buf = ""; }
      else if (e.key.length === 1) buf += e.key;
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /* ---- checkout ---- */
  const flat = () => {
    const totals: Record<string, number> = {};
    for (const l of priced) {
      totals[l.item.id] = (totals[l.item.id] ?? 0) + l.line.qty;
      for (const e of l.ex) totals[e.m.id] = (totals[e.m.id] ?? 0) + e.qty;
    }
    return Object.entries(totals).map(([itemId, qty]) => ({ itemId, qty }));
  };

  async function send(pin?: string) {
    if (!priced.length) { play("error"); setError("Add at least one item first."); return; }
    if (disc.on && discVal > 0 && !disc.reason.trim()) { play("error"); setError("Add a reason for the discount."); return; }
    setBusy(true); setError("");
    const extrasNote = priced.filter((l) => l.ex.length).map((l) => `${l.item.name}: ${l.ex.map((e) => `+${e.m.name}${e.qty > 1 ? ` x${e.qty}` : ""}`).join(", ")}`).join("; ");
    play("whoosh");
    try {
      const res = await fetch("/api/staff/orders", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeSlug: SLUG, kind: type, table, method: pay, lines: flat(), tag: tag.trim(), note: [extrasNote, note].filter(Boolean).join(" · "),
          discount: disc.on && discVal > 0 ? { type: disc.type, value: discVal, reason: disc.reason, pin } : undefined,
        }),
      });
      const d = await res.json();
      if (res.status === 403 && d.code === "NEEDS_APPROVAL") { play("error"); setApproval({ pin: "", error: pin ? "That PIN is not correct." : "" }); return; }
      if (!res.ok) throw new Error(d.error ?? "Could not send the order");
      setApproval(null);
      if (d.order) { // cash: confirmed by the cashier, released straight away
        setTimeout(() => play("success"), 180);
        toast(`#${d.order.tag} paid in cash and sent to the kitchen`, "ok");
        clear(); loadAll();
      } else { // momo/card: wait for the gateway to confirm before anything reaches the kitchen
        const pr = await fetch(`/api/checkout-intents/${d.intent.id}/payments`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ method: pay }) });
        const pd = await pr.json();
        if (!pr.ok) throw new Error(pd.error ?? "Could not start the payment");
        setPending({ intentId: d.intent.id, method: pay as "momo" | "card", totalMinor: d.intent.totalMinor, status: "pending", checkoutUrl: pd.attempt?.checkoutUrl });
      }
    } catch (e) {
      play("error");
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally { setBusy(false); }
  }

  // Poll the pending gateway payment. The order only appears after the server verifies it.
  useEffect(() => {
    if (!pending || pending.status === "paid") return;
    const t = setInterval(async () => {
      const r = await fetch(`/api/checkout-intents/${pending.intentId}`);
      if (!r.ok) return;
      const d = await r.json();
      const failed = d.intent.status === "awaiting_payment" && d.attempt?.status === "failed";
      setPending((p) => (p ? { ...p, status: failed ? "failed" : d.intent.status, txnId: d.txnId, checkoutUrl: d.attempt?.checkoutUrl ?? p.checkoutUrl } : p));
      if (d.intent.status === "paid") { play("success"); toast("Payment confirmed. Order sent to the kitchen.", "ok"); clear(); loadAll(); setTimeout(() => setPending(null), 1200); }
    }, 1500);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- polling only depends on the open checkout
  }, [pending?.intentId, pending?.status]);

  async function retryPending() {
    if (!pending) return;
    const r = await fetch(`/api/checkout-intents/${pending.intentId}/payments`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ method: pending.method }) });
    if (r.ok) setPending({ ...pending, status: "pending", msg: undefined }); else { play("error"); setPending({ ...pending, msg: (await r.json()).error }); }
  }
  async function sandbox(action: string) {
    if (!pending?.txnId) return;
    const r = await fetch(`/api/sandbox/gateway/${pending.txnId}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) });
    const d = await r.json();
    setPending((p) => (p ? { ...p, msg: `Webhook: ${(d.results ?? []).map((x: { outcome?: string; duplicate?: boolean; error?: string }) => x.error ?? (x.duplicate ? "duplicate ignored" : x.outcome)).join(", ")}` } : p));
  }

  async function openShift() {
    const floatMinor = Math.round(Number(shiftForm) * 100);
    const r = await fetch("/api/shift", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "open", floatMinor }) });
    if (r.ok) { setShiftForm(null); play("success"); toast("Shift opened. Cash sales are on.", "ok"); loadAll(); } else { play("error"); toast((await r.json()).error, "err"); }
  }

  const stepBtn = "flex h-6 w-6 items-center justify-center rounded-full border-2 border-ink transition active:scale-90";
  const tableOf = (label: string) => tables.find((t) => t.label === label);

  return (
    <div className="grid min-h-full lg:h-full lg:grid-cols-[minmax(0,1fr)_360px]">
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

      {/* LEFT: menu (compact) */}
      <SetupGuide />
      <section className="min-w-0 p-3 sm:p-5 lg:overflow-y-auto">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="mr-auto text-xl font-extrabold tracking-tight sm:text-2xl">New order</h1>

          {/* shift status: cash needs an open shift */}
          {shift ? (
            <Link href="/dashboard/reports" title="Start the cash drawer. Tap for the daily sales summary" className="flex items-center gap-1.5 rounded-full border-2 border-ink bg-mint px-3 py-1.5 text-[11px] font-extrabold"><Wallet size={13} /> Shift open · drawer {ghs(shift.expectedMinor / 100)}</Link>
          ) : shiftForm === null ? (
            <button onClick={() => setShiftForm("")} className="flex items-center gap-1.5 rounded-full border-2 border-ink bg-butter px-3 py-1.5 text-[11px] font-extrabold"><Wallet size={13} /> No shift · open to take cash</button>
          ) : (
            <div className="flex items-center gap-1 rounded-full border-2 border-ink bg-white p-1 pl-3 text-[11px] font-extrabold">
              Float GH₵
              <input autoFocus value={shiftForm} onChange={(e) => setShiftForm(e.target.value.replace(/[^\d.]/g, ""))} inputMode="decimal" placeholder="0" className="w-14 bg-transparent text-center outline-none" aria-label="Cash at the start" />
              <button onClick={openShift} className="rounded-full bg-forest px-3 py-1 text-white">Open</button>
              <button data-sound="off" aria-label="Cancel" onClick={() => setShiftForm(null)} className="px-1 text-ink/70"><X size={12} /></button>
            </div>
          )}

          <div className="flex items-center gap-1 rounded-full border-2 border-ink bg-white p-1" role="group" aria-label="Menu grid columns">
            <LayoutGrid size={14} className="ml-1.5 text-ink/70" />
            {COLS.map((n) => (
              <button key={n} data-sound="toggle" onClick={() => pickCols(n)} aria-label={`${n} columns`} aria-pressed={cols === n} className={`h-6 w-6 rounded-full text-[11px] font-extrabold transition ${cols === n ? "bg-ink text-white" : "text-ink/75 hover:bg-cream"}`}>{n}</button>
            ))}
          </div>
          <button onClick={() => setScanning(true)} aria-label="Scan a barcode with the camera" className="flex w-full items-center justify-center gap-2 rounded-full border-2 border-ink bg-sun px-4 py-2 text-[13px] font-extrabold transition hover:-translate-y-0.5 sm:w-auto"><ScanBarcode size={15} /> Scan barcode</button>
          <div className="relative w-full sm:w-52">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink/70" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search dishes" className="!rounded-full !py-2 !pl-9 !text-[13px]" />
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <Card className="bg-mint px-3 py-2 p-4">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold text-ink/75">Today&apos;s sales</p>
              <button data-sound="toggle" onClick={toggleHide} aria-label={hideSales ? "Show sales" : "Hide sales"} title={hideSales ? "Show sales" : "Hide sales"} className="-mr-1 flex h-5 w-5 items-center justify-center rounded-full text-ink/70 transition hover:bg-white/70 hover:text-ink">
                {hideSales ? <EyeOff size={13} /> : <Eye size={13} />}
              </button>
            </div>
            <p key={String(hideSales)} className="pop whitespace-nowrap text-[13px] font-extrabold tracking-tight min-[430px]:text-base sm:text-lg">{hideSales ? "GH₵ ••••" : ghs(sales)}</p>
          </Card>
          {[["Paid orders", String(orders.length), "bg-lilac"], ["In kitchen", String(active), "bg-butter"]].map(([l, v, bg]) => (
            <div key={l} className={`nb ${bg} px-3 py-2 !rounded-xl`}>
              <p className="text-[10px] font-bold text-ink/75">{l}</p>
              <p className="whitespace-nowrap text-[13px] font-extrabold tracking-tight min-[430px]:text-base sm:text-lg">{v}</p>
            </div>
          ))}
        </div>

        <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1">
          {cats.map((c) => {
            const Icon = CAT_ICON[c] ?? UtensilsCrossed;
            const n = c === "All" ? dishes.length : dishes.filter((d) => d.category === c).length;
            return (
              <button key={c} onClick={() => setCat(c)} className={`flex shrink-0 items-center gap-2 rounded-xl border-2 border-ink px-2.5 py-1.5 text-left transition hover:-translate-y-0.5 ${cat === c ? "bg-sun shadow-[2px_2px_0_#0b130f]" : "bg-white"}`}>
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/70 ring-2 ring-ink"><Icon size={14} /></span>
                <span><b className="block text-xs leading-tight">{c}</b><span className="text-[10px] font-semibold text-ink/70">{n} items</span></span>
              </button>
            );
          })}
        </div>

        <div className={`mt-3 grid gap-2.5 ${cols ? "" : "grid-cols-2 sm:grid-cols-3 xl:grid-cols-4"}`} style={cols ? { gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` } : undefined}>
          {shown.map((m, i) => (
            <Card key={m.id} className="nb-lift group relative cursor-pointer gap-0 overflow-hidden rounded-2xl p-0 text-left" style={{ animation: `rise .5s ${Math.min(i, 8) * 0.04}s both` }} onClick={() => setOpen(m)}>
              <div className="relative overflow-hidden">
                <img src={m.image} alt={m.name} className="h-24 w-full object-cover transition duration-500 group-hover:scale-110 sm:h-[104px]" />
                <span className="absolute left-2 top-2 rounded-full border-2 border-ink bg-white px-2 py-0.5 text-[11px] font-extrabold">{ghs(m.price)}</span>
                {inCart(m.id) > 0 && <span key={inCart(m.id)} className="pop absolute right-2 top-2 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-ink bg-forest px-1 text-[11px] font-extrabold text-white">×{inCart(m.id)}</span>}
              </div>
              <div className="flex items-center gap-1.5 px-2.5 py-2">
                <div className="min-w-0 flex-1"><p className="truncate text-[13px] font-extrabold leading-tight">{m.name}</p><p className="truncate text-[10px] font-medium text-ink/70">{m.category}</p></div>
                <button data-sound="off" aria-label={`Quick add ${m.name}`} onClick={(e) => { e.stopPropagation(); addLine(m.id); play("add"); }} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-sun transition hover:rotate-90 active:scale-90"><Plus size={14} strokeWidth={3} /></button>
              </div>
            </Card>
          ))}
        </div>
        {!shown.length && menu.length > 0 && <p className="py-12 text-center text-sm font-semibold text-ink/70">No dishes match your search.</p>}
      </section>

      {/* RIGHT: ticket */}
      <aside className="flex flex-col border-t-2 border-ink bg-white p-4 sm:p-5 lg:min-h-0 lg:overflow-y-auto lg:border-l-2 lg:border-t-0">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold">Current order</h2>
          <span className="rounded-full bg-butter px-3 py-1 text-xs font-extrabold">{itemCount} item{itemCount === 1 ? "" : "s"}</span>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-2xl bg-cream p-1.5">
          {TYPES.map(([id, label, Icon]) => (
            <button key={id} onClick={() => setType(id)} className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-extrabold transition ${type === id ? "border-2 border-ink bg-white shadow-[2px_2px_0_#0b130f]" : "border-2 border-transparent text-ink/70"}`}>
              <Icon size={13} /> {label}
            </button>
          ))}
        </div>

        {type === "dine_in" && (
          <div className="mt-3">
            <p className="mb-1.5 text-[10px] font-extrabold uppercase tracking-widest text-ink/70">Which table is this for?</p>
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
              {session.laravel && tables.length === 0 && <a href="/dashboard/tables" className="rounded-lg border-2 border-dashed border-ink/50 px-3 py-1.5 text-xs font-extrabold text-ink/75">No tables yet. Draw your table layout</a>}
              {(tables.length || session.laravel ? tables : Array.from({ length: 8 }, (_, i) => ({ id: `t${i + 1}`, label: String(i + 1), state: "available" } as TableRow))).map((t) => (
                <button key={t.id} disabled={t.state === "unavailable"} onClick={() => { setTable(t.label); if (t.state === "occupied") toast(`Table ${t.label} is occupied. This will be added to the same table.`, "bell"); }} aria-label={`Table ${t.label} (${t.state})`} title={t.state} className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 text-xs font-extrabold transition ${table === t.label ? "border-ink ring-2 ring-sun" : "border-ink/70"} ${TABLE_TONE[t.state]}`}>{t.label}</button>
              ))}
            </div>
            {tableOf(table) && <p className="mt-1 text-[10px] font-semibold capitalize text-ink/70">Table {table} · {tableOf(table)!.state}</p>}
          </div>
        )}

        <div className="mt-3 min-h-[140px] flex-1 space-y-2 overflow-y-auto">
          {!priced.length && (
            <div className="flex h-full flex-col items-center justify-center py-8 text-center text-ink/70">
              <Store size={36} strokeWidth={1.5} />
              <p className="mt-3 text-sm font-bold">No items yet. Tap a dish, scan a barcode, or use + for a quick add.</p>
            </div>
          )}
          {priced.map(({ idx, line, item, ex, total: lt }) => (
            <div key={`${idx}-${line.itemId}`} className="slide-in rounded-2xl border-2 border-ink bg-cream/60 p-2.5">
              <div className="flex items-center gap-2.5">
                {item.image ? <img src={item.image} alt="" className="h-10 w-10 rounded-lg object-cover" /> : <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-butter font-extrabold">+</span>}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-extrabold leading-tight">{item.name}</p>
                  <p className="text-[11px] font-semibold text-ink/70">{ghs(item.price)} each</p>
                </div>
                <div className="flex items-center gap-1">
                  <button data-sound="off" onClick={() => bumpDish(idx, -1)} aria-label="One less" className={`${stepBtn} bg-white`}>{line.qty === 1 ? <Trash2 size={11} /> : <Minus size={11} />}</button>
                  <span className="w-5 text-center text-[13px] font-extrabold">{line.qty}</span>
                  <button data-sound="off" onClick={() => bumpDish(idx, 1)} aria-label="One more" className={`${stepBtn} bg-sun`}><Plus size={11} /></button>
                </div>
              </div>
              {ex.length > 0 && (
                <div className="mt-2 space-y-1 border-t border-dashed border-ink/20 pt-2">
                  {ex.map((e) => (
                    <div key={e.m.id} className="flex items-center gap-2 text-[11px]">
                      <span className="flex-1 truncate font-bold">+ {e.m.name} <span className="font-medium text-ink/70">{ghs(e.m.price)}</span></span>
                      <button data-sound="off" onClick={() => bumpExtra(idx, e.m.id, -1)} aria-label={`One less ${e.m.name}`} className={`${stepBtn} !h-5 !w-5 bg-white`}>{e.qty === 1 ? <X size={10} /> : <Minus size={10} />}</button>
                      <span className="w-4 text-center font-extrabold">{e.qty}</span>
                      <button data-sound="off" onClick={() => bumpExtra(idx, e.m.id, 1)} aria-label={`One more ${e.m.name}`} className={`${stepBtn} !h-5 !w-5 bg-sun`}><Plus size={10} /></button>
                    </div>
                  ))}
                </div>
              )}
              <div className="mt-2 flex items-center justify-between">
                <button data-sound="off" onClick={() => removeLine(idx)} className="flex items-center gap-1 text-[10px] font-bold text-ink/70 hover:text-ink"><Trash2 size={11} /> Remove</button>
                <p key={lt} className="pop text-[13px] font-extrabold">{ghs(lt)}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-3 flex gap-2">
          <Input value={tag} onChange={(e) => setTag(e.target.value.replace(/[^\w-]/g, "").slice(0, 6))} placeholder="Call #" aria-label="Call number for the kitchen" title="Number the kitchen will call out (leave empty for an automatic one)" className="!w-[88px] shrink-0 !rounded-xl !py-2 text-center text-[13px] font-extrabold" />
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note for the kitchen" className="!rounded-xl !py-2 text-[13px]" />
        </div>

        {/* discount: above 10% needs a manager */}
        <div className="mt-2">
          <button data-sound="toggle" onClick={() => setDisc((d) => ({ ...d, on: !d.on }))} className="flex items-center gap-1.5 text-[11px] font-extrabold text-ink/75 hover:text-ink"><Percent size={12} /> {disc.on ? "Remove discount" : "Add discount"}</button>
          {disc.on && (
            <div className="slide-in mt-1.5 space-y-1.5 rounded-xl border-2 border-ink bg-cream/60 p-2">
              <div className="flex gap-1.5">
                <div className="grid grid-cols-2 gap-0.5 rounded-lg bg-white p-0.5 ring-1 ring-ink/30">
                  {(["percent", "amount"] as const).map((k) => <button key={k} onClick={() => setDisc((d) => ({ ...d, type: k }))} className={`rounded-md px-2 py-1 text-[11px] font-extrabold ${disc.type === k ? "bg-ink text-white" : ""}`}>{k === "percent" ? "%" : "GH₵"}</button>)}
                </div>
                <Input value={disc.value} onChange={(e) => setDisc((d) => ({ ...d, value: e.target.value.replace(/[^\d.]/g, "") }))} inputMode="decimal" placeholder="Amount" aria-label="Discount value" className="!rounded-lg !py-1.5 text-[12px]" />
              </div>
              <Input value={disc.reason} onChange={(e) => setDisc((d) => ({ ...d, reason: e.target.value }))} placeholder="Reason (required)" className="!rounded-lg !py-1.5 text-[12px]" />
              <p className="text-[10px] font-semibold text-ink/70">Over 10% needs manager approval.</p>
            </div>
          )}
        </div>

        <div className="mt-3 grid grid-cols-3 gap-1.5">
          {PAY.map(([id, label, Icon]) => (
            <button key={id} data-sound="toggle" onClick={() => setPay(id)} className={`flex items-center justify-center gap-1.5 rounded-xl border-2 border-ink px-2 py-1.5 text-xs font-extrabold transition ${pay === id ? "bg-forest text-white" : "bg-white"}`}>
              <Icon size={13} /> {label}
            </button>
          ))}
        </div>
        <p className="mt-1 text-[10px] font-semibold text-ink/70">{pay === "cash" ? "Cash is recorded by you and needs an open shift." : "The kitchen gets this order only after the payment is confirmed."}</p>

        <div className="mt-3 border-t-2 border-dashed border-ink/20 pt-3">
          <div className="flex justify-between text-xs font-semibold text-ink/75"><span>Subtotal</span><span>{ghs(subtotal)}</span></div>
          {discAmt > 0 && <div className="flex justify-between text-xs font-semibold text-forest"><span>Discount</span><span>− {ghs(discAmt)}</span></div>}
          <div className="mt-0.5 flex justify-between text-xl font-extrabold"><span>Total</span><span key={total} className="pop">{ghs(total)}</span></div>
          {error && <p className="pop mt-2 flex items-center gap-2 rounded-xl border-2 border-ink bg-blush px-3 py-2 text-xs font-bold"><AlertCircle size={14} /> {error}</p>}
          <Button data-sound="off" onClick={() => send()} disabled={busy} className="mt-3 h-12 w-full text-base">{busy ? "Working…" : pay === "cash" ? `Take cash · ${ghs(total)}` : `Request payment · ${ghs(total)}`}</Button>
          {priced.length > 0 && <button data-sound="off" onClick={clear} className="mt-2 w-full text-center text-xs font-bold text-ink/70 hover:text-ink">Clear order</button>}
        </div>
      </aside>

      {scanning && <BarcodeScanner onScan={lookupCode} onClose={() => setScanning(false)} />}

      {open && <ProductModal item={open} extras={extras} brand="#0c513f" onClose={() => setOpen(null)} onAddLine={addLine} />}

      {/* manager approval */}
      {approval && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/60 p-4 backdrop-blur-sm">
          <div className="pop w-full max-w-xs rounded-3xl border-2 border-ink bg-white p-6">
            <p className="flex items-center gap-2 font-extrabold"><ShieldCheck size={18} /> Manager approval</p>
            <p className="mt-1 text-sm font-medium text-ink/75">This discount is above the 10% limit. Ask a manager to enter their PIN.</p>
            <Input autoFocus type="password" inputMode="numeric" value={approval.pin} onChange={(e) => setApproval({ pin: e.target.value, error: "" })} onKeyDown={(e) => { if (e.key === "Enter" && approval.pin) send(approval.pin); }} placeholder="Manager PIN" aria-label="Manager PIN" className="mt-4 text-center tracking-[0.4em]" />
            {approval.error && <p className="mt-2 text-xs font-bold text-red-600">{approval.error}</p>}
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button size="sm" variant="outline" data-sound="off" onClick={() => setApproval(null)}>Cancel</Button>
              <Button size="sm" data-sound="off" onClick={() => send(approval.pin)} disabled={!approval.pin || busy}>Approve</Button>
            </div>
          </div>
        </div>
      )}

      {/* waiting for the customer's mobile money / card payment */}
      {pending && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/60 p-4 backdrop-blur-sm">
          <div className="pop w-full max-w-sm rounded-3xl border-2 border-ink bg-white p-6 text-center">
            {pending.status === "paid" ? (
              <>
                <span className="pop mx-auto flex h-16 w-16 items-center justify-center rounded-full border-2 border-ink bg-leaf"><Check size={30} strokeWidth={3} /></span>
                <h2 className="mt-3 text-xl font-extrabold">Payment confirmed</h2>
                <p className="text-sm font-medium text-ink/75">Sent to the kitchen.</p>
              </>
            ) : (
              <>
                <span className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full border-2 border-ink ${pending.status === "pending" ? "pulse-ring bg-sun" : "bg-blush"}`}>{pending.method === "card" ? <CreditCard size={24} /> : <Smartphone size={24} />}</span>
                <h2 className="mt-3 text-xl font-extrabold">{pending.status === "pending" ? <><Loader2 size={16} className="mr-1.5 inline animate-spin" />Waiting for payment</> : pending.status === "failed" ? "Payment failed" : pending.status === "expired" ? "Checkout expired" : pending.status === "quarantined" ? "Payment under review" : "Waiting"}</h2>
                <p className="mt-1 text-2xl font-extrabold">{ghs(pending.totalMinor / 100)}</p>
                <p className="mt-1 text-sm font-medium text-ink/75">{pending.status === "pending" ? pending.checkoutUrl ? "Waiting for the customer to pay. Nothing reaches the kitchen until Paystack confirms it." : "Ask the customer to approve the prompt. Nothing reaches the kitchen until it is confirmed." : pending.status === "quarantined" ? "The amount did not match. Finance will review it. No order was released." : "No order was created."}</p>
                {pending.status === "pending" && pending.checkoutUrl && (
                  <div className="mt-4 rounded-2xl border-2 border-ink bg-cream p-3">
                    <div className="mx-auto w-fit rounded-xl border-2 border-ink bg-white p-2"><QRCodeSVG value={pending.checkoutUrl} size={150} /></div>
                    <p className="mt-2 text-[11px] font-bold">The customer scans this to pay with mobile money or card on their own phone.</p>
                    <a href={pending.checkoutUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block text-[11px] font-extrabold underline">Or open the payment page here</a>
                  </div>
                )}
                {pending.msg && <p className="mt-2 rounded-lg bg-cream px-2 py-1 text-[11px] font-bold">{pending.msg}</p>}
                {pending.status === "pending" && pending.txnId && (
                  <div className="mt-4 rounded-2xl border-2 border-dashed border-ink/40 bg-cream p-3 text-left">
                    <p className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-ink/75"><FlaskConical size={12} /> Sandbox gateway · no real money</p>
                    <div className="mt-2 grid grid-cols-3 gap-1.5">
                      {[["approve", "Approve"], ["decline", "Decline"], ["approve_wrong_amount", "Wrong amt"]].map(([a, l]) => <Button variant="outline" size="sm" key={a} data-sound="off" onClick={() => sandbox(a)} className="!px-1 !text-[11px]">{l}</Button>)}
                    </div>
                  </div>
                )}
                <div className="mt-4 grid gap-2">
                  {pending.status === "failed" && <Button size="sm" data-sound="off" onClick={retryPending}>Try again</Button>}
                  <Button size="sm" variant="outline" data-sound="off" onClick={() => setPending(null)}>{pending.status === "pending" ? "Close (keeps waiting)" : "Close"}</Button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
