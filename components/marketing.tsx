import Link from "next/link";
import {
  ArrowRight, BarChart3, Bot, ChefHat, CloudOff, Globe, HandPlatter, MonitorSmartphone, QrCode,
  ReceiptText, ShieldCheck, ShoppingBasket, Users, Check, Store, Gift,
} from "lucide-react";
import Logo from "./Logo";
import Reveal from "./Reveal";

export const marquee = ["Kitchen app", "Waiter app", "QR menus", "Online checkout", "Spin-It games", "WhatsApp AI agent", "Loyalty points", "Works offline", "Receipts & invoices", "Audit logs"];

export const stack = [
  {
    bg: "bg-lilac", tag: "In-store", title: "Take orders. Fire the kitchen.",
    body: "Waiters take orders at the table, the kitchen sees them instantly, and the ready screen keeps everyone in sync. No shouting. No lost tickets.",
    points: ["Waiter app for table orders", "Real-time kitchen display", "Ready / picking screen", "Shifts & performance tracking"],
    icon: ChefHat,
  },
  {
    bg: "bg-butter", tag: "Storefront", title: "Your own branded website.",
    body: "Upload a logo, set a header, pick a color. Your online store is live in minutes, with checkout, loyalty points, discount codes and live order tracking.",
    points: ["Logo, header, color & font builder", "Pickup & delivery checkout", "Points and discount codes", "Live order tracking for customers"],
    icon: Store,
  },
  {
    bg: "bg-sky", tag: "Digital menu", title: "Scan. Browse. Order.",
    body: "Print a QR code for every table. Guests scan, browse your menu and order, right from their phone. Play Spin-It for a surprise reward.",
    points: ["Per-table QR codes", "Spin-It reward wheel", "Mobile-first ordering", "Works with your storefront"],
    icon: QrCode,
  },
  {
    bg: "bg-blush", tag: "WhatsApp", title: "An AI that sells while you sleep.",
    body: "Your AI sales agent answers customer questions and takes orders on WhatsApp and your website, 24/7. In your tone, from your menu.",
    points: ["Takes orders automatically", "Answers questions instantly", "Syncs to your kitchen", "24/7, no extra staff"],
    icon: Bot,
  },
];

export const features = [
  [HandPlatter, "Waiter app", "Table orders, faster and error-free."],
  [MonitorSmartphone, "Ready screen", "Preparing, Ready, Picking at a glance."],
  [ShoppingBasket, "Inventory", "Track stock, barcodes and products live."],
  [Users, "Customers", "Order history and loyalty in one place."],
  [ReceiptText, "Receipts & invoices", "Branded, with a full tax breakdown."],
  [BarChart3, "Reports", "Real-time sales and performance."],
  [CloudOff, "Works offline", "No internet? No wahala. It syncs later."],
  [ShieldCheck, "Audit logs", "A secure record of every key action."],
  [Gift, "Loyalty & games", "Points, codes and Spin-It rewards."],
  [Globe, "Online orders", "Receive and manage orders directly."],
] as const;

export const faqs = [
  ["Do I need special hardware?", "No. SubaPOS runs in the browser on any tablet, phone or laptop. Pair it with a receipt printer and card reader if you like."],
  ["What happens when the internet drops?", "Sales keep going. SubaPOS stores them on the device and syncs automatically when you're back online."],
  ["Can customers order from their phones?", "Yes. Your storefront and table QR menus both support online ordering with live tracking."],
  ["How does the WhatsApp AI agent work?", "It reads your menu and prices, answers customer questions and takes orders on WhatsApp, then sends them straight to your kitchen."],
  ["Is there a contract?", "No. Pay monthly (GH₵300) or yearly (GH₵3,000) and save 17%. Cancel anytime."],
  ["Can I use my own logo and colors?", "Yes. The storefront builder lets you upload a logo, pick a header image, a primary color and a heading font, then publish in one click."],
  ["Which payment methods are supported?", "Pay at pickup today, with mobile money and card checkout on the way."],
];

/** Hero for inner pages. */
export function PageHero({ tag, title, sub, children }: { tag: string; title: React.ReactNode; sub: string; children?: React.ReactNode }) {
  return (
    <section className="relative overflow-hidden bg-butter pb-16 pt-32 sm:pb-20 sm:pt-40">
      <div className="drift absolute -left-20 top-28 h-52 w-52 rounded-full bg-tangerine/90 sm:h-72 sm:w-72" />
      <div className="drift absolute -right-14 top-32 h-40 w-40 rounded-full bg-[#c4f23a] sm:h-56 sm:w-56" style={{ animationDelay: "-3s" }} />
      <div className="relative mx-auto max-w-4xl px-5 text-center">
        <span className="rise inline-block rounded-full border-2 border-ink bg-white px-4 py-1.5 text-xs font-extrabold uppercase tracking-widest">{tag}</span>
        <h1 className="rise mt-5 text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl" style={{ animationDelay: ".08s" }}>{title}</h1>
        <p className="rise mx-auto mt-5 max-w-xl text-base font-medium text-ink/70 sm:text-lg" style={{ animationDelay: ".16s" }}>{sub}</p>
        {children && <div className="rise mt-8 flex flex-wrap justify-center gap-3" style={{ animationDelay: ".24s" }}>{children}</div>}
      </div>
    </section>
  );
}

export function Marquee() {
  return (
    <div className="overflow-hidden border-y-2 border-ink bg-forest py-4 text-white">
      <div className="marquee-track">
        {[...marquee, ...marquee].map((m, i) => (
          <span key={i} className="mx-5 flex items-center gap-5 whitespace-nowrap text-base font-extrabold sm:mx-6 sm:gap-6 sm:text-lg">
            {m} <span className="text-sun">✺</span>
          </span>
        ))}
      </div>
    </div>
  );
}

export function StackCards({ id }: { id?: string }) {
  return (
    <section className="bg-cream px-4 py-16 sm:px-5 sm:py-24" id={id}>
      <div className="mx-auto max-w-5xl">
        <Reveal>
          <h2 className="mx-auto max-w-2xl text-center text-3xl font-extrabold tracking-tight sm:text-5xl">What&apos;s on the deck?</h2>
          <p className="mx-auto mt-4 max-w-xl text-center text-base font-medium text-ink/65 sm:text-lg">Sell in-store, online and on WhatsApp, all from one place.</p>
        </Reveal>
        <div className="mt-10 space-y-5 sm:mt-14 sm:space-y-6">
          {stack.map((s, i) => (
            <div key={s.title} className="md:sticky" style={{ top: 96 + i * 18 }}>
              <div className={`nb nb-shadow ${s.bg} grid gap-6 p-6 sm:gap-8 sm:p-10 md:grid-cols-[1.1fr_1fr]`}>
                <div>
                  <span className="inline-flex items-center gap-2 rounded-full border-2 border-ink bg-white px-3 py-1 text-xs font-extrabold uppercase tracking-wider"><s.icon size={14} /> {s.tag}</span>
                  <h3 className="mt-4 text-2xl font-extrabold leading-tight tracking-tight sm:text-4xl">{s.title}</h3>
                  <p className="mt-3 max-w-md text-sm font-medium text-ink/70 sm:text-base">{s.body}</p>
                </div>
                <ul className="space-y-2.5 self-center">
                  {s.points.map((p) => (
                    <li key={p} className="flex items-center gap-3 rounded-2xl border-2 border-ink bg-white px-4 py-3 text-sm font-bold sm:text-base">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-leaf"><Check size={14} strokeWidth={3} /></span> {p}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FeatureGrid() {
  return (
    <section className="bg-night px-4 py-16 text-white sm:px-5 sm:py-24">
      <div className="mx-auto max-w-6xl">
        <Reveal>
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-5xl">Everything in <span className="text-sun">one place.</span></h2>
          <p className="mt-3 max-w-lg font-medium text-white/60">More than a POS. SubaPOS gives you the tools to run every part of the business.</p>
        </Reveal>
        <div className="mt-10 grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-5">
          {features.map(([Icon, t, d], i) => (
            <Reveal key={t} delay={(i % 5) * 70}>
              <div className="group h-full rounded-3xl border-2 border-white/10 bg-night-2 p-5 transition duration-300 hover:-translate-y-1.5 hover:border-sun">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-leaf/15 text-leaf transition group-hover:bg-sun group-hover:text-ink"><Icon size={22} /></span>
                <h3 className="mt-4 font-extrabold">{t}</h3>
                <p className="mt-1 text-sm font-medium text-white/55">{d}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function PricingSection({ id, heading = true }: { id?: string; heading?: boolean }) {
  return (
    <section id={id} className="bg-cream px-4 py-16 sm:px-5 sm:py-24">
      <div className="mx-auto max-w-4xl">
        {heading && <Reveal><h2 className="text-center text-3xl font-extrabold tracking-tight sm:text-5xl">Simple pricing.</h2></Reveal>}
        <div className="mt-10 grid gap-8 md:grid-cols-2 md:gap-6">
          <Reveal>
            <div className="nb nb-shadow nb-lift h-full bg-white p-7 sm:p-8">
              <p className="font-bold text-ink/60">Monthly</p>
              <p className="mt-2 text-4xl font-extrabold sm:text-5xl">GH₵300<span className="text-base font-semibold text-ink/50"> /mo</span></p>
              <ul className="mt-6 space-y-2.5 font-semibold">{["All features included", "Unlimited orders", "Cancel anytime"].map((x) => <li key={x} className="flex gap-2"><Check className="text-leaf" size={20} strokeWidth={3} />{x}</li>)}</ul>
              <Link href="/setup" className="btn btn-white mt-8 w-full">Choose monthly</Link>
            </div>
          </Reveal>
          <Reveal delay={100}>
            <div className="nb nb-shadow nb-lift relative h-full bg-forest p-7 text-white sm:p-8">
              <span className="absolute -top-4 right-6 rotate-3 rounded-full border-2 border-ink bg-sun px-3 py-1 text-xs font-extrabold text-ink">SAVE 17%</span>
              <p className="font-bold text-white/70">Yearly</p>
              <p className="mt-2 text-4xl font-extrabold sm:text-5xl">GH₵3,000<span className="text-base font-semibold text-white/60"> /yr</span></p>
              <ul className="mt-6 space-y-2.5 font-semibold">{["Everything in monthly", "2 months free", "Priority support"].map((x) => <li key={x} className="flex gap-2"><Check className="text-sun" size={20} strokeWidth={3} />{x}</li>)}</ul>
              <Link href="/setup" className="btn btn-sun mt-8 w-full">Choose yearly</Link>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

export function FaqSection({ id, limit, heading = true }: { id?: string; limit?: number; heading?: boolean }) {
  return (
    <section id={id} className="bg-lilac px-4 py-16 sm:px-5 sm:py-24">
      <div className="mx-auto max-w-3xl">
        {heading && <Reveal><h2 className="text-3xl font-extrabold tracking-tight sm:text-5xl">FAQs.</h2></Reveal>}
        <div className="mt-8 space-y-3 sm:mt-10">
          {faqs.slice(0, limit).map(([q, a]) => (
            <details key={q} className="nb group bg-white px-5 py-4 sm:px-6 sm:py-5 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer items-center justify-between gap-4 font-extrabold">
                {q}
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-butter text-xl transition-transform duration-300 group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 text-sm font-medium text-ink/70 sm:text-base">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function CtaSection({ title = "Your storefront is ready when you are.", secondary }: { title?: string; secondary?: { href: string; label: string } }) {
  return (
    <section className="relative overflow-hidden bg-forest px-5 py-20 text-center text-white sm:py-24">
      <div className="drift absolute -left-10 top-10 h-32 w-32 rounded-full bg-tangerine sm:h-40 sm:w-40" />
      <div className="drift absolute -right-8 bottom-6 h-36 w-36 rounded-full bg-[#c4f23a] sm:h-48 sm:w-48" style={{ animationDelay: "-4s" }} />
      <Reveal className="relative">
        <h2 className="mx-auto max-w-2xl text-3xl font-extrabold tracking-tight sm:text-6xl">{title}</h2>
        <p className="mt-4 font-medium text-white/70">Design it. Take the order. Put the menu on the table.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/setup" className="btn btn-sun">Get started <ArrowRight size={18} /></Link>
          {secondary && <Link href={secondary.href} className="btn btn-white">{secondary.label}</Link>}
        </div>
      </Reveal>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="bg-ink px-5 py-12 text-white/70">
      <div className="mx-auto grid max-w-6xl gap-8 text-sm font-medium sm:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Logo dark size={34} />
          <p className="mt-3 max-w-xs">The all-in-one POS for restaurants. Sell in-store, online and on WhatsApp.</p>
        </div>
        <div className="space-y-2">
          <p className="font-extrabold text-white">Product</p>
          <Link className="block hover:text-sun" href="/features">Features</Link>
          <Link className="block hover:text-sun" href="/storefront">Storefront</Link>
          <Link className="block hover:text-sun" href="/pricing">Pricing</Link>
          <Link className="block hover:text-sun" href="/faq">FAQ</Link>
        </div>
        <div className="space-y-2">
          <p className="font-extrabold text-white">Contact</p>
          <p>0545514179</p>
          <p className="break-all">info@clevertech.studio</p>
          <p>subapos.com</p>
        </div>
      </div>
    </footer>
  );
}
