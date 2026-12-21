import Link from "next/link";
import Reveal from "./Reveal";
import { ArrowRight, Bot, ChefHat, CloudOff, Gift, HandPlatter, Package, QrCode, ReceiptText, Store, BarChart3, Check, Wifi, Users } from "lucide-react";

type Tile = { Icon: typeof Bot; title: string; desc: string };

const small: Tile[] = [
  { Icon: HandPlatter, title: "Waiter app", desc: "Take orders at the table. Fast, error-free." },
  { Icon: QrCode, title: "QR & tablet ordering", desc: "Guests scan, browse and order from their phone." },
  { Icon: Store, title: "Online orders", desc: "Your own storefront with checkout and tracking." },
  { Icon: Gift, title: "Loyalty", desc: "Points and discount codes that bring people back." },
  { Icon: Package, title: "Inventory", desc: "Stock, barcodes and products, live." },
  { Icon: ReceiptText, title: "Receipts & invoices", desc: "Branded, with the full tax breakdown." },
  { Icon: BarChart3, title: "Reports & audit logs", desc: "Real-time sales and a record of every action." },
  { Icon: Users, title: "Staff and roles", desc: "Each person sees only what their job needs." },
];

function SmallCard({ Icon, title, desc, i = 0 }: Tile & { i?: number }) {
  return (
    <Reveal delay={i * 70} className="h-full">
    <article className="group flex h-full items-start gap-4 rounded-2xl border border-ink/10 bg-white p-5 transition duration-200 hover:border-forest/30 hover:shadow-[0_12px_32px_-18px_rgba(12,81,63,0.35)] sm:block sm:p-6">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-mint text-forest transition-colors group-hover:bg-forest group-hover:text-white"><Icon size={20} /></span>
      <div>
        <h3 className="text-base font-semibold tracking-tight sm:mt-5">{title}</h3>
        <p className="mt-1 text-sm leading-6 text-ink/65 sm:mt-1.5">{desc}</p>
      </div>
    </article>
    </Reveal>
  );
}

/** A bento grid: two feature cards with a little visual, plus plain tiles. */
export default function FeatureCards() {
  return (
    <>
      <div className="mt-10 grid gap-3 sm:mt-14 sm:gap-4 md:grid-cols-2 lg:grid-cols-3 lg:gap-5">
        {/* Kitchen: a live ticket flow */}
        <Reveal className="md:col-span-2 lg:row-span-2">
        <article className="h-full rounded-2xl border border-ink/10 bg-white p-6 sm:p-8">
          <span className="flex size-11 items-center justify-center rounded-xl bg-mint text-forest"><ChefHat size={20} /></span>
          <h3 className="mt-5 text-xl font-semibold tracking-tight sm:text-2xl">Orders reach the kitchen the second they are sent.</h3>
          <p className="mt-2 max-w-md text-sm leading-6 text-ink/65 sm:text-base sm:leading-7">Waiters, the kitchen and the ready screen all see the same live order, so nothing gets lost between them.</p>
          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            {[
              ["Placed", "2x Jollof, 1x Waakye", "Table 4", "bg-sun/70"],
              ["Preparing", "3x Fried chicken", "Table 2", "bg-tangerine/20"],
              ["Ready", "1x Banku and tilapia", "Pickup", "bg-mint"],
            ].map(([stage, item, where, tone]) => (
              <div key={stage} className="rounded-xl border border-ink/10 bg-cream p-4">
                <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${tone}`}>{stage}</span>
                <p className="mt-3 text-sm font-semibold">{item}</p>
                <p className="mt-0.5 text-xs text-ink/55">{where}</p>
              </div>
            ))}
          </div>
        </article>
        </Reveal>

        {/* WhatsApp AI: a short chat */}
        <Reveal delay={120} className="lg:row-span-2">
        <article className="h-full rounded-2xl bg-forest p-6 text-white sm:p-8">
          <span className="flex size-11 items-center justify-center rounded-xl bg-white/15"><Bot size={20} /></span>
          <h3 className="mt-5 text-xl font-semibold tracking-tight">An AI that sells while you sleep.</h3>
          <p className="mt-2 text-sm leading-6 text-white/70">It answers questions and takes orders on WhatsApp, 24/7, in your tone.</p>
          <div className="mt-8 space-y-2.5 text-sm">
            <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-white/15 px-3.5 py-2">Do you have waakye?</p>
            <p className="w-fit max-w-[85%] rounded-2xl rounded-bl-md bg-white px-3.5 py-2 text-ink">Yes. Waakye with beef is GH₵40. Want one?</p>
            <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-white/15 px-3.5 py-2">Yes, for pickup.</p>
            <p className="flex w-fit items-center gap-1.5 rounded-2xl rounded-bl-md bg-white px-3.5 py-2 text-ink"><Check size={14} className="text-forest" /> Order sent to the kitchen</p>
          </div>
        </article>
        </Reveal>

        {small.slice(0, 3).map((t, i) => <SmallCard key={t.title} {...t} i={i} />)}

        {/* Offline: a status pill */}
        <Reveal delay={210} className="h-full">
        <article className="h-full rounded-2xl border border-ink/10 bg-white p-5 transition duration-200 hover:border-forest/30 sm:p-6">
          <span className="flex size-11 items-center justify-center rounded-xl bg-mint text-forest"><CloudOff size={20} /></span>
          <h3 className="mt-5 text-base font-semibold tracking-tight">Works offline</h3>
          <p className="mt-1.5 text-sm leading-6 text-ink/65">No internet? Sales continue and sync later.</p>
          <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-cream px-3 py-1 text-xs font-medium text-ink/70"><Wifi size={13} className="text-forest" /> 3 sales waiting to sync</p>
        </article>
        </Reveal>

        {small.slice(3).map((t, i) => <SmallCard key={t.title} {...t} i={i + 4} />)}
      </div>
      <p className="mt-10"><Link href="/features" className="group inline-flex items-center gap-2 text-sm font-medium underline decoration-ink/30 underline-offset-4 hover:decoration-ink">See every feature <ArrowRight size={15} className="transition-transform group-hover:translate-x-1" /></Link></p>
    </>
  );
}
