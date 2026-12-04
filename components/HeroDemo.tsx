"use client";
/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useRef, useState } from "react";
import { BellRing, ChefHat, Gift, MessageCircle, Plus, RotateCcw } from "lucide-react";

const img = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=300&q=60`;
const DISHES = [
  { id: "noodles", name: "Meat Noodles", price: 160, src: img("photo-1569718212165-3a8278d5f624") },
  { id: "chicken", name: "Grilled Chicken", price: 82, src: img("photo-1598103442097-8b74394b95c6") },
  { id: "jollof", name: "Jollof & Chicken", price: 120, src: img("photo-1604329760661-e71dc83f8f26") },
  { id: "waakye", name: "Beef Waakye", price: 70, src: img("photo-1547592180-85f173990554") },
];
type View = "pos" | "kitchen";
type Status = "placed" | "preparing" | "ready";
const NEXT: Record<Status, string> = { placed: "Start preparing", preparing: "Mark ready", ready: "Picked up" };

/** Interactive hero: autoplays the order flow (add dishes, send to kitchen, prepare, ready). Click it to take over. */
export default function HeroDemo() {
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [view, setView] = useState<View>("pos");
  const [status, setStatus] = useState<Status>("placed");
  const [manual, setManual] = useState(false);
  const [cursor, setCursor] = useState({ x: 40, y: 40, show: false, tap: 0 });
  const box = useRef<HTMLDivElement>(null);
  const targets = useRef<Record<string, HTMLElement | null>>({});
  const run = useRef(0);

  const lines = DISHES.filter((d) => counts[d.id]).map((d) => ({ ...d, qty: counts[d.id] }));
  const total = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const count = lines.reduce((s, l) => s + l.qty, 0);

  const add = (id: string) => setCounts((c) => ({ ...c, [id]: (c[id] ?? 0) + 1 }));
  const send = () => { if (!count) return; setStatus("placed"); setView("kitchen"); };
  const reset = () => { setCounts({}); setView("pos"); setStatus("placed"); };
  const advance = () => {
    if (status === "placed") setStatus("preparing");
    else if (status === "preparing") setStatus("ready");
    else reset();
  };

  const setTarget = (k: string) => (el: HTMLElement | null) => { targets.current[k] = el; };

  const play = useCallback(async () => {
    const id = ++run.current;
    const sleep = (ms: number) => new Promise<void>((res, rej) => setTimeout(() => (run.current === id ? res() : rej(new Error("stop"))), ms));
    const moveTo = async (k: string) => {
      const el = targets.current[k], b = box.current;
      if (!el || !b) return;
      const r = el.getBoundingClientRect(), c = b.getBoundingClientRect();
      setCursor((cu) => ({ ...cu, show: true, x: r.left - c.left + r.width * 0.6, y: r.top - c.top + r.height * 0.6 }));
      await sleep(750);
    };
    const tap = async () => { setCursor((cu) => ({ ...cu, tap: cu.tap + 1 })); await sleep(260); };
    try {
      for (;;) {
        setCounts({}); setView("pos"); setStatus("placed");
        await sleep(1100);
        for (const k of ["noodles", "noodles", "chicken", "waakye"]) { await moveTo(k); await tap(); setCounts((c) => ({ ...c, [k]: (c[k] ?? 0) + 1 })); await sleep(250); }
        await moveTo("send"); await tap(); setStatus("placed"); setView("kitchen");
        await sleep(700);
        await moveTo("advance"); await tap(); setStatus("preparing");
        await sleep(1500);
        await moveTo("advance"); await tap(); setStatus("ready");
        await sleep(3000);
      }
    } catch { /* cancelled by the user taking over */ }
  }, []);

  useEffect(() => {
    const t = setTimeout(play, 0); // start after mount
    const runRef = run;
    return () => { clearTimeout(t); runRef.current++; };
  }, [play]);

  const takeOver = () => {
    if (manual) return;
    run.current++;
    setManual(true);
    setCursor((c) => ({ ...c, show: false }));
  };
  const watchAgain = () => { setManual(false); play(); };

  const stickerA = view === "pos"
    ? ["Table 4", count ? `${count} item${count > 1 ? "s" : ""} · GH₵${total}` : "Open · waiting for order"]
    : status === "ready" ? ["Order ready", "Table 4 · notify guest"] : ["New order", `ORD-098075 · GH₵${total}`];

  return (
    <div>
    <div className="relative">
      <div ref={box} onPointerDown={takeOver} className="relative mx-auto w-full max-w-[640px] cursor-pointer select-none rounded-[1.8rem] border-[3px] border-ink bg-night p-2.5 shadow-[6px_6px_0_#0b130f] sm:rounded-[2.2rem] sm:p-3 sm:shadow-[10px_10px_0_#0b130f]">
        <div className="overflow-hidden rounded-[1.4rem] bg-cream sm:rounded-[1.6rem]">
          <div className="flex items-center gap-2 border-b-2 border-ink/10 bg-white px-3 py-2.5 sm:px-4">
            <span className="h-2.5 w-2.5 rounded-full bg-tangerine" /><span className="h-2.5 w-2.5 rounded-full bg-sun" /><span className="h-2.5 w-2.5 rounded-full bg-leaf" />
            <span className="ml-2 truncate text-xs font-bold text-ink/60">A Plus Restaurant · {view === "pos" ? "Terminal" : "Kitchen"}</span>
            <span className="ml-auto flex items-center gap-1 rounded-full bg-mint px-2.5 py-0.5 text-[10px] font-bold text-forest"><span className="pulse-ring h-1.5 w-1.5 rounded-full bg-leaf" /> Live</span>
          </div>

          <div className="h-[330px] sm:h-[360px]">
            {view === "pos" ? (
              <div key="pos" className="slide-in grid h-full grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-2 p-2.5 sm:gap-3 sm:p-3">
                <div className="min-w-0">
                  <div className="mb-2 flex gap-1.5 text-[10px] font-bold">
                    <span className="rounded-full bg-ink px-2.5 py-1 text-white">All</span>
                    <span className="rounded-full bg-white px-2.5 py-1">Noodles</span>
                    <span className="rounded-full bg-white px-2.5 py-1">Chicken</span>
                    <span className="hidden rounded-full bg-white px-2.5 py-1 min-[420px]:inline">Rice</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {DISHES.map((d) => (
                      <button key={d.id} ref={setTarget(d.id)} onClick={() => add(d.id)} className="relative rounded-2xl border-2 border-ink bg-white p-1.5 text-left transition active:scale-95">
                        <img src={d.src} alt="" className="h-[68px] w-full rounded-xl object-cover sm:h-20" />
                        {counts[d.id] ? <span key={counts[d.id]} className="pop absolute right-2.5 top-2.5 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-ink bg-forest px-1 text-[10px] font-extrabold text-white">×{counts[d.id]}</span> : null}
                        <p className="mt-1.5 truncate px-1 text-[11px] font-bold">{d.name}</p>
                        <div className="flex items-center justify-between px-1 pb-0.5">
                          <span className="text-[11px] font-extrabold text-forest">GH₵{d.price}</span>
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-ink text-white"><Plus size={12} /></span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex min-w-0 flex-col rounded-2xl border-2 border-ink bg-white p-2.5 sm:p-3">
                  <p className="text-xs font-extrabold">Table 4 · Dine-in</p>
                  <div className="mt-2 flex-1 space-y-1.5 overflow-hidden text-[10px] sm:text-[11px]">
                    {!lines.length && <p className="pt-6 text-center font-semibold text-ink/35">Tap a dish to add it</p>}
                    {lines.map((l) => (
                      <div key={l.id} className="slide-in flex justify-between gap-1"><span className="truncate">{l.qty}× {l.name}</span><b>{l.price * l.qty}</b></div>
                    ))}
                  </div>
                  <div className="my-2 border-t-2 border-dashed border-ink/20" />
                  <div className="flex justify-between gap-2 text-xs font-extrabold"><span>Total</span><span key={total} className="pop">GH₵{total}</span></div>
                  <button ref={setTarget("send")} onClick={send} className={`mt-2 rounded-full py-2 text-center text-[11px] font-bold text-white transition ${count ? "bg-forest" : "bg-forest/40"}`}>Send to kitchen</button>
                </div>
              </div>
            ) : (
              <div key="kitchen" className="slide-in h-full p-2.5 sm:p-3">
                <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold"><ChefHat size={14} /> Kitchen display</div>
                <div className="grid h-[calc(100%-1.75rem)] grid-cols-3 gap-2">
                  {([["placed", "Placed", "bg-sun"], ["preparing", "Preparing", "bg-tangerine"], ["ready", "Ready", "bg-leaf"]] as const).map(([s, label, bg]) => (
                    <div key={s} className="rounded-xl bg-white/70 p-1.5">
                      <p className={`mb-1.5 rounded-full border-2 border-ink px-1 py-0.5 text-center text-[10px] font-extrabold ${bg}`}>{label}</p>
                      {status === s && (
                        <div key={s} className="pop rounded-xl border-2 border-ink bg-white p-1.5 text-[10px]">
                          <b className="text-forest">ORD-098075</b>
                          <p className="font-bold">Table 4</p>
                          <ul className="my-1 space-y-0.5 text-ink/70">{lines.map((l) => <li key={l.id} className="truncate">{l.qty}× {l.name}</li>)}</ul>
                          <button ref={setTarget("advance")} onClick={advance} className="w-full rounded-full bg-forest py-1 text-[10px] font-bold text-white">{NEXT[s]}</button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* scripted cursor */}
        {cursor.show && (
          <div className="pointer-events-none absolute left-0 top-0 z-20 transition-transform duration-700 ease-out" style={{ transform: `translate(${cursor.x}px, ${cursor.y}px)` }}>
            <span key={cursor.tap} className="absolute -left-4 -top-4 h-8 w-8 rounded-full bg-sun/70 [animation:tap_.5s_ease-out_both]" />
            <svg width="22" height="22" viewBox="0 0 24 24" className="relative drop-shadow-md"><path d="M4 3l16 7-7 2-2 7z" fill="#0b130f" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" /></svg>
          </div>
        )}
      </div>

      {/* floating stickers that react to the flow */}
      <div key={stickerA.join()} className="pop absolute -left-6 -top-6 hidden rounded-2xl border-2 border-ink bg-white px-4 py-3 shadow-[4px_4px_0_#0b130f] sm:block" style={{ rotate: "-5deg" }}>
        <p className="text-[10px] font-bold uppercase tracking-wider text-forest">{stickerA[0]}</p>
        <p className="text-sm font-extrabold">{stickerA[1]}</p>
      </div>
      {view === "kitchen" && status === "ready" && (
        <div className="pop absolute -right-3 bottom-16 hidden items-center gap-1.5 rounded-2xl border-2 border-ink bg-sun px-4 py-3 text-sm font-extrabold shadow-[4px_4px_0_#0b130f] sm:flex" style={{ rotate: "4deg" }}>
          <BellRing size={16} /> Guest notified
        </div>
      )}
      {view === "kitchen" && status !== "ready" && (
        <div className="pop absolute -right-3 bottom-16 hidden items-center gap-1.5 rounded-2xl border-2 border-ink bg-sun px-4 py-3 text-sm font-extrabold shadow-[4px_4px_0_#0b130f] sm:flex" style={{ rotate: "4deg" }}>
          <Gift size={16} /> +{Math.floor(total / 10)} points earned
        </div>
      )}
      <div className="float absolute -bottom-6 left-10 hidden items-center gap-2 rounded-full border-2 border-ink bg-leaf px-4 py-2 text-sm font-extrabold shadow-[4px_4px_0_#0b130f] sm:flex">
        <MessageCircle size={16} /> WhatsApp agent online
      </div>

    </div>

      <p className="mt-9 flex items-center justify-center gap-3 text-center text-xs font-bold text-ink/55 sm:mt-10">
        {manual ? (
          <button onClick={watchAgain} className="flex items-center gap-1.5 rounded-full border-2 border-ink bg-white px-3 py-1.5 text-ink transition hover:-translate-y-0.5"><RotateCcw size={13} /> Watch the demo again</button>
        ) : (
          "Live demo. Click anywhere to try it yourself."
        )}
      </p>
    </div>
  );
}
