/* eslint-disable @next/next/no-img-element */
import { Bot, Check, ChefHat, CloudOff, Gift, Search, Send, Star, Wifi } from "lucide-react";

const DISH = {
  noodles: "https://deeskitchengh.com/hero-images/grilled-fish-banku.jpg",
  chicken: "https://dynamic-media-cdn.tripadvisor.com/media/photo-o/25/23/ce/7b/grilled-chicken.jpg?h=-1&s=1&w=600",
  jollof: "https://accrabites.com/images/JollofChickenClassic-2-p-800.png",
  waakye: "https://images.bolt.eu/store/2025/2025-10-29/e0570d57-a7c1-40f6-8b8f-23e4ba2e3765.png",
  fried: "https://marwako.vercel.app/marwako/friedricechicken.JPG",
};

/* ---------- device frames ---------- */
export function Phone({ children, className = "", tilt = 0 }: { children: React.ReactNode; className?: string; tilt?: number }) {
  return (
    <div className={`relative aspect-[9/18.5] w-[210px] shrink-0 rounded-[2rem] border-[3px] border-ink bg-ink p-1.5 sm:w-[230px] ${className}`} style={{ transform: `rotate(${tilt}deg)` }}>
      <div className="absolute left-1/2 top-2.5 z-10 h-4 w-16 -translate-x-1/2 rounded-full bg-ink" />
      <div className="relative h-full w-full overflow-hidden rounded-[1.6rem] bg-white pt-7 text-[10px] text-ink">{children}</div>
    </div>
  );
}

export function Tablet({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`relative aspect-[4/3] w-full max-w-[540px] rounded-[1.6rem] border-[3px] border-ink bg-night p-2 ${className}`}>
      <div className="h-full w-full overflow-hidden rounded-[1.1rem] bg-cream text-[10px] text-ink">{children}</div>
    </div>
  );
}

const Bar = ({ children }: { children: React.ReactNode }) => <div className="flex items-center justify-between border-b border-ink/10 bg-white px-3 py-2 font-semibold">{children}</div>;

/* ---------- 1. Waiter app ---------- */
export function WaiterMock() {
  return (
    <div className="flex items-end gap-4">
      <Phone tilt={-3}>
        <Bar><span>Tables</span><span className="rounded-full bg-mint px-2 py-0.5 text-forest">Shift 1</span></Bar>
        <div className="grid grid-cols-3 gap-1.5 p-2.5">
          {[["1", "free"], ["2", "busy"], ["3", "busy"], ["4", "mine"], ["5", "free"], ["6", "busy"], ["7", "free"], ["8", "mine"], ["9", "free"]].map(([n, s]) => (
            <div key={n} className={`flex aspect-square flex-col items-center justify-center rounded-xl border border-ink/15 font-semibold ${s === "free" ? "bg-white" : s === "busy" ? "bg-tangerine" : "bg-sun"}`}>
              <span className="text-sm">{n}</span><span className="text-[8px] font-bold uppercase">{s}</span>
            </div>
          ))}
        </div>
        <div className="mx-2.5 rounded-xl bg-ink px-3 py-2 text-center font-bold text-white">+ New order</div>
      </Phone>
      <Phone className="hidden sm:block" tilt={3}>
        <Bar><span>Table 4</span><span className="text-forest">GH₵ 180</span></Bar>
        <div className="space-y-1.5 p-2.5">
          {[[DISH.jollof, "Jollof Rice", "2"], [DISH.chicken, "Grilled Chicken", "1"], [DISH.waakye, "Waakye", "1"]].map(([i, n, q]) => (
            <div key={n} className="flex items-center gap-2 rounded-xl border border-ink/15 p-1.5"><img referrerPolicy="no-referrer" src={i} alt="" className="h-9 w-9 rounded-lg object-cover" /><b className="flex-1">{n}</b><span className="rounded-full bg-butter px-2 font-semibold">×{q}</span></div>
          ))}
        </div>
        <div className="mx-2.5 rounded-full bg-forest py-2 text-center font-bold text-white">Send to kitchen</div>
      </Phone>
    </div>
  );
}

/* ---------- 2. Kitchen ---------- */
export function KitchenMock() {
  const col = (t: string, c: string, items: string[][]) => (
    <div className="flex-1 rounded-xl bg-white/60 p-1.5">
      <p className={`mb-1.5 rounded-full px-2 py-0.5 text-center font-semibold ${c}`}>{t}</p>
      <div className="space-y-1.5">{items.map(([id, a, b]) => (
        <div key={id} className="rounded-lg border border-ink/15 bg-white p-1.5"><b className="text-[9px] text-forest">{id}</b><p className="font-bold">{a}</p><p className="text-ink/70">{b}</p></div>
      ))}</div>
    </div>
  );
  return (
    <Tablet>
      <Bar><span className="flex items-center gap-1.5"><ChefHat size={13} /> Kitchen display</span><span className="rounded-full bg-mint px-2 py-0.5 text-forest">● 5 active</span></Bar>
      <div className="flex gap-2 p-2.5">
        {col("Placed", "bg-sun", [["ORD-098071", "2× Jollof", "Table 4"], ["ORD-098072", "1× Banku", "Pickup"]])}
        {col("Preparing", "bg-tangerine", [["ORD-098069", "3× Fried Chicken", "Table 2"]])}
        {col("Ready", "bg-leaf", [["ORD-098068", "1× Waakye", "Pickup"]])}
      </div>
    </Tablet>
  );
}

/* ---------- 3. QR ordering ---------- */
export function QrMock() {
  return (
    <div className="flex items-end gap-4">
      <div className="hidden w-[170px] rotate-[-4deg] rounded-2xl border-[3px] border-ink bg-cream p-4 text-center sm:block">
        <p className="text-[9px] font-semibold uppercase tracking-widest text-tangerine">A Plus</p>
        <p className="font-semibold">Scan for the menu</p>
        <div className="mx-auto mt-2 grid h-24 w-24 grid-cols-7 gap-px rounded-lg bg-white p-1.5">
          {Array.from({ length: 49 }).map((_, i) => <span key={i} className={[0, 1, 2, 4, 5, 6, 7, 13, 14, 20, 21, 27, 28, 34, 35, 41, 42, 43, 44, 46, 47, 48, 9, 17, 25, 31, 38, 24, 16, 32].includes(i) ? "bg-ink" : "bg-white"} />)}
        </div>
        <p className="mt-2 rounded-full bg-sun px-2 py-1 text-[10px] font-semibold">Table 4 · Order here</p>
      </div>
      <Phone tilt={3}>
        <div className="relative h-24"><img referrerPolicy="no-referrer" src={DISH.fried} alt="" className="h-full w-full object-cover" /><div className="absolute inset-0 bg-gradient-to-t from-ink/70 to-transparent" /><b className="absolute bottom-2 left-3 text-sm text-white">A Plus Restaurant</b></div>
        <div className="flex gap-1 px-2.5 py-2">{["All", "Chicken", "Rice"].map((c, i) => <span key={c} className={`rounded-full border border-ink/15 px-2 py-0.5 font-bold ${i === 0 ? "bg-forest text-white" : ""}`}>{c}</span>)}</div>
        <div className="grid grid-cols-2 gap-1.5 px-2.5">{[[DISH.jollof, "Jollof", "55"], [DISH.waakye, "Waakye", "45"]].map(([i, n, p]) => <div key={n} className="overflow-hidden rounded-xl border border-ink/15"><img referrerPolicy="no-referrer" src={i} alt="" className="h-14 w-full object-cover" /><p className="px-1.5 pt-1 font-bold">{n}</p><p className="px-1.5 pb-1 font-semibold text-forest">GH₵{p}</p></div>)}</div>
        <div className="absolute inset-x-3 bottom-3 rounded-full bg-forest py-2 text-center font-bold text-white">View cart · 2</div>
      </Phone>
    </div>
  );
}

/* ---------- 4. Online orders ---------- */
export function OnlineMock() {
  const steps = [["Placed", true], ["Preparing", true], ["Ready", false], ["Picked up", false]] as const;
  return (
    <div className="flex items-end gap-4">
      <Phone tilt={-3}>
        <Bar><span>Checkout</span><span>Cart · 3</span></Bar>
        <div className="space-y-1.5 p-2.5">
          {["Full name", "Phone / WhatsApp"].map((f) => <div key={f} className="rounded-xl border border-ink/15 px-2.5 py-2 text-ink/70">{f}</div>)}
          <div className="grid grid-cols-2 gap-1.5 pt-1"><div className="rounded-xl border border-ink/15 bg-butter p-2 font-bold">Pickup</div><div className="rounded-xl border border-ink/15 p-2 font-bold">Delivery</div></div>
          <div className="rounded-xl bg-lilac p-2 font-bold">240 points · <span className="underline">Use</span></div>
          <div className="flex justify-between pt-1 font-semibold"><span>Total</span><span>GH₵ 134.00</span></div>
        </div>
        <div className="mx-2.5 rounded-full bg-forest py-2 text-center font-bold text-white">Place order</div>
      </Phone>
      <Phone className="hidden sm:block" tilt={3}>
        <div className="p-3"><p className="text-[8px] font-semibold uppercase tracking-widest text-forest">Order ORD-098070</p><p className="text-sm font-semibold">Jollof Rice with Chicken</p>
          <ol className="mt-4 space-y-3">{steps.map(([s, d]) => <li key={s} className={`flex items-center gap-2 font-bold ${d ? "" : "opacity-35"}`}><span className={`flex h-5 w-5 items-center justify-center rounded-full border border-ink/15 ${d ? "bg-leaf" : "bg-white"}`}>{d && <Check size={10} strokeWidth={3} />}</span>{s}</li>)}</ol></div>
      </Phone>
    </div>
  );
}

/* ---------- 5. Loyalty & games ---------- */
export function LoyaltyMock() {
  return (
    <div className="flex items-end gap-4">
      <Phone tilt={-3} className="!bg-ink">
        <div className="h-full bg-night p-3 text-center text-white">
          <p className="text-left text-[8px] font-semibold uppercase tracking-widest text-sun">Spin to win</p>
          <p className="mb-3 text-left text-sm font-semibold">Spin-to-win game</p>
          <div className="relative mx-auto h-32 w-32 rounded-full border-4 border-sun" style={{ background: "conic-gradient(#16b3a0 0 90deg,#ff884d 90deg 180deg,#8c77ec 180deg 270deg,#ffc501 270deg 360deg)", transform: "rotate(24deg)" }}>
            <span className="absolute left-1/2 top-1/2 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-night text-sun"><Star size={13} fill="currentColor" /></span>
          </div>
          <div className="mx-auto mt-4 w-24 rounded-full bg-sun py-1.5 font-semibold text-ink">SPIN</div>
          <p className="mt-2 font-bold text-sun">10% off your next order!</p>
        </div>
      </Phone>
      <Phone className="hidden sm:block" tilt={3}>
        <div className="space-y-2 p-3">
          <div className="rounded-2xl bg-forest p-3 text-white"><p className="text-[8px] uppercase tracking-widest opacity-70">Your points</p><p className="text-2xl font-semibold">240</p><p className="text-[9px] opacity-70">= GH₵ 24.00 off</p></div>
          <div className="flex items-center gap-2 rounded-xl border border-dashed border-ink/20 p-2"><Gift size={16} /><b className="flex-1">WELCOME</b><span className="rounded-full bg-sun px-2 font-semibold">10%</span></div>
          <div className="rounded-xl bg-butter p-2 font-bold">Earn 1 point per GH₵10</div>
        </div>
      </Phone>
    </div>
  );
}

/* ---------- 6. Inventory ---------- */
export function InventoryMock() {
  const rows = [["Jollof Rice with Chicken", 42, "bg-leaf"], ["Grilled Chicken", 18, "bg-sun"], ["Waakye with Beef and Egg", 6, "bg-tangerine"], ["Banku with Grilled Tilapia", 55, "bg-leaf"], ["Gari", 3, "bg-tangerine"]] as const;
  return (
    <Tablet>
      <Bar><span>Inventory</span><span className="flex items-center gap-1 rounded-full bg-white px-2 py-0.5 ring-1 ring-ink/20"><Search size={11} /> Scan barcode</span></Bar>
      <div className="space-y-1.5 p-2.5">
        {rows.map(([n, q, c]) => (
          <div key={n} className="flex items-center gap-2 rounded-xl border border-ink/15 bg-white px-2.5 py-2">
            <b className="w-32 truncate">{n}</b>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-ink/10"><div className={`h-full rounded-full ${c}`} style={{ width: `${Math.min(q, 60) / 0.6}%` }} /></div>
            <span className="w-14 text-right font-semibold">{q} left</span>
          </div>
        ))}
        <p className="rounded-xl bg-tangerine/20 px-2.5 py-1.5 font-bold text-ink">2 items are running low</p>
      </div>
    </Tablet>
  );
}

/* ---------- 7. Receipts ---------- */
export function ReceiptMock() {
  return (
    <Phone tilt={-2}>
      <div className="m-3 rounded-lg border border-dashed border-ink/40 bg-cream p-3 font-mono">
        <p className="text-center text-xs font-semibold">A PLUS RESTAURANT</p>
        <p className="text-center text-[8px] opacity-60">Accra · 0545514179</p>
        <div className="my-2 border-t border-dashed border-ink/40" />
        {[["2× Banku and Tilapia", "170.00"], ["1× Grilled Chicken", "25.00"], ["1× Waakye", "45.00"]].map(([a, b]) => <div key={a} className="flex justify-between py-0.5"><span>{a}</span><span>{b}</span></div>)}
        <div className="my-2 border-t border-dashed border-ink/40" />
        <div className="flex justify-between"><span>Subtotal</span><span>240.00</span></div>
        <div className="flex justify-between"><span>VAT 15%</span><span>31.30</span></div>
        <div className="flex justify-between"><span>Discount</span><span>-24.00</span></div>
        <div className="mt-1 flex justify-between text-xs font-semibold"><span>TOTAL</span><span>GH₵ 216.00</span></div>
        <div className="mt-3 flex justify-center gap-1"><span className="rounded-full bg-forest px-2 py-1 font-sans text-[8px] font-bold text-white">Print</span><span className="rounded-full bg-sun px-2 py-1 font-sans text-[8px] font-bold">WhatsApp</span></div>
      </div>
    </Phone>
  );
}

/* ---------- 8. Reports ---------- */
export function ReportsMock() {
  const bars = [35, 52, 44, 70, 62, 88, 76];
  return (
    <Tablet>
      <Bar><span>Today</span><span className="rounded-full bg-mint px-2 py-0.5 text-forest">+18%</span></Bar>
      <div className="grid grid-cols-3 gap-2 p-2.5">
        {[["Sales", "GH₵ 6,420"], ["Orders", "256"], ["Avg. order", "GH₵ 25"]].map(([a, b]) => <div key={a} className="rounded-xl border border-ink/15 bg-white p-2"><p className="text-ink/70">{a}</p><p className="text-sm font-semibold">{b}</p></div>)}
      </div>
      <div className="mx-2.5 flex h-[88px] items-end gap-2 rounded-xl border border-ink/15 bg-white p-2.5">
        {bars.map((h, i) => <div key={i} className={`flex-1 rounded-t-md ${i === 5 ? "bg-forest" : "bg-leaf/70"}`} style={{ height: `${h}%` }} />)}
      </div>
    </Tablet>
  );
}

/* ---------- 9. Offline ---------- */
export function OfflineMock() {
  return (
    <div className="flex items-end gap-4">
      <Phone tilt={-3}>
        <div className="flex items-center gap-1.5 bg-tangerine px-3 py-1.5 font-semibold"><CloudOff size={12} /> You&apos;re offline. Sales are saved.</div>
        <div className="space-y-1.5 p-2.5">
          {["ORD-098071 · GH₵ 55", "ORD-098072 · GH₵ 45", "ORD-098073 · GH₵ 85"].map((o) => <div key={o} className="flex items-center justify-between rounded-xl border border-ink/15 p-2 font-bold">{o}<span className="rounded-full bg-sun px-1.5 text-[8px]">queued</span></div>)}
        </div>
        <div className="mx-2.5 rounded-xl bg-butter p-2 text-center font-bold">3 sales waiting to sync</div>
      </Phone>
      <Phone className="hidden sm:block" tilt={3}>
        <div className="flex items-center gap-1.5 bg-leaf px-3 py-1.5 font-semibold"><Wifi size={12} /> Back online. Syncing…</div>
        <div className="space-y-1.5 p-2.5">
          {["ORD-098071", "ORD-098072", "ORD-098073"].map((o) => <div key={o} className="flex items-center justify-between rounded-xl border border-ink/15 p-2 font-bold">{o}<span className="flex h-4 w-4 items-center justify-center rounded-full bg-leaf"><Check size={9} strokeWidth={3} /></span></div>)}
        </div>
        <p className="px-3 text-center font-bold text-forest">All synced</p>
      </Phone>
    </div>
  );
}

/* ---------- 10. WhatsApp AI ---------- */
export function WhatsappMock() {
  const m = (me: boolean, t: string) => <div className={`max-w-[85%] rounded-2xl px-2.5 py-1.5 font-medium ${me ? "ml-auto rounded-br-sm bg-[#d9fdd3]" : "rounded-bl-sm bg-white"}`}>{t}</div>;
  return (
    <Phone tilt={2}>
      <div className="flex items-center gap-2 bg-forest px-3 py-2 text-white"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/20"><Bot size={14} /></span><div><p className="font-semibold">A Plus · AI agent</p><p className="text-[8px] opacity-70">online</p></div></div>
      <div className="h-full space-y-1.5 bg-[#efe7dc] p-2.5">
        {m(true, "Hi, what's good today?")}
        {m(false, "Welcome! Try our Jollof Rice with Chicken (GH₵55) or Waakye with Beef and Egg (GH₵45).")}
        {m(true, "1 noodles for pickup please")}
        {m(false, "Your cart is GH₵55. Pay securely here to confirm: pay.pastapos.com/ci_8f3a. We start cooking once it is paid.")}
        <div className="flex items-center gap-1.5 pt-1"><span className="flex-1 rounded-full bg-white px-3 py-1.5 text-ink/70">Message</span><span className="flex h-6 w-6 items-center justify-center rounded-full bg-forest text-white"><Send size={11} /></span></div>
      </div>
    </Phone>
  );
}


/* ---------- Storefront builder ---------- */
export function BuilderMock() {
  return (
    <Tablet>
      <div className="grid h-full grid-cols-[34%_1fr]">
        <div className="space-y-2 border-r border-ink/10 bg-white p-2.5">
          <p className="font-semibold">Storefront</p>
          <div className="rounded-lg border border-ink/20 px-2 py-1.5">A Plus Restaurant</div>
          <p className="text-[8px] font-semibold uppercase tracking-widest text-ink/70">Colour</p>
          <div className="flex gap-1.5">{["#0c513f", "#ff884d", "#8c77ec", "#e11d8f"].map((c, i) => <span key={c} className={`h-5 w-5 rounded-md ${i === 0 ? "ring-2 ring-ink ring-offset-1" : ""}`} style={{ background: c }} />)}</div>
          <p className="text-[8px] font-semibold uppercase tracking-widest text-ink/70">Header</p>
          <div className="grid grid-cols-3 gap-1">{[DISH.fried, DISH.jollof, DISH.noodles].map((i) => <img key={i} src={i} alt="" className="h-7 rounded object-cover" />)}</div>
          <div className="rounded-full bg-sun py-1.5 text-center font-semibold">Publish</div>
        </div>
        <div className="overflow-hidden">
          <div className="relative h-16"><img referrerPolicy="no-referrer" src={DISH.chicken} alt="" className="h-full w-full object-cover" /><div className="absolute inset-0 bg-gradient-to-t from-ink/70 to-transparent" /><b className="absolute bottom-1.5 left-2.5 text-white">A Plus Restaurant</b></div>
          <div className="grid grid-cols-3 gap-1.5 p-2">{[DISH.noodles, DISH.waakye, DISH.jollof].map((i) => <div key={i} className="overflow-hidden rounded-lg border border-ink/15 bg-white"><img referrerPolicy="no-referrer" src={i} alt="" className="h-10 w-full object-cover" /><div className="m-1 rounded-full bg-forest py-0.5 text-center font-bold text-white">+ Add</div></div>)}</div>
        </div>
      </div>
    </Tablet>
  );
}
