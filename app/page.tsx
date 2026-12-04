import Link from "next/link";
import {
  ArrowRight, BarChart3, Bot, ChefHat, CloudOff, Globe, HandPlatter, MonitorSmartphone, QrCode,
  ReceiptText, ShieldCheck, ShoppingBasket, Sparkles, Users, Check, MessageCircle, Store, Gift,
} from "lucide-react";
import Nav from "@/components/Nav";
import Logo from "@/components/Logo";
import Reveal from "@/components/Reveal";
import PosMockup from "@/components/PosMockup";

const marquee = ["Kitchen app", "Waiter app", "QR menus", "Online checkout", "Spin-It games", "WhatsApp AI agent", "Loyalty points", "Works offline", "Receipts & invoices", "Audit logs"];

const stack = [
  {
    bg: "bg-lilac", tag: "In-store", title: "Take orders. Fire the kitchen.",
    body: "Waiters take orders at the table, the kitchen sees them instantly, and the ready screen keeps everyone in sync. No shouting. No lost tickets.",
    points: ["Waiter app for table orders", "Real-time kitchen display", "Ready / picking screen", "Shifts & performance tracking"],
    icon: ChefHat,
  },
  {
    bg: "bg-butter", tag: "Storefront", title: "Your own branded website.", id: "storefront",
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

const features = [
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

const faqs = [
  ["Do I need special hardware?", "No. SubaPOS runs in the browser on any tablet, phone or laptop. Pair it with a receipt printer and card reader if you like."],
  ["What happens when the internet drops?", "Sales keep going. SubaPOS stores them on the device and syncs automatically when you're back online."],
  ["Can customers order from their phones?", "Yes. Your storefront and table QR menus both support online ordering with live tracking."],
  ["How does the WhatsApp AI agent work?", "It reads your menu and prices, answers customer questions and takes orders on WhatsApp, then sends them straight to your kitchen."],
  ["Is there a contract?", "No. Pay monthly (GH₵300) or yearly (GH₵3,000) and save 17%. Cancel anytime."],
];

export default function Home() {
  return (
    <main className="overflow-x-clip">
      <Nav />

      {/* HERO */}
      <section className="relative bg-butter pb-24 pt-36">
        <div className="drift absolute -left-24 top-24 h-72 w-72 rounded-full bg-tangerine/90 blur-[2px]" />
        <div className="drift absolute -right-16 top-40 h-56 w-56 rounded-full bg-[#c4f23a]" style={{ animationDelay: "-3s" }} />
        <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-cream to-transparent" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-5 lg:grid-cols-[1.05fr_1fr]">
          <div>
            <span className="rise inline-flex items-center gap-2 rounded-full border-2 border-ink bg-white px-4 py-1.5 text-xs font-bold">
              <Sparkles size={14} className="text-tangerine" /> The all-in-one restaurant POS
            </span>
            <h1 className="rise mt-5 text-[2.9rem] font-extrabold leading-[1.02] tracking-tight sm:text-6xl lg:text-[4.4rem]" style={{ animationDelay: ".08s" }}>
              Run your whole <span className="relative inline-block">restaurant
                <svg className="absolute -inset-x-3 -inset-y-2 h-[calc(100%+1rem)] w-[calc(100%+1.5rem)]" viewBox="0 0 320 90" fill="none" preserveAspectRatio="none">
                  <path className="draw" d="M300 20C250-6 40-2 14 36c-14 28 70 50 160 48 100-2 150-30 140-58-4-12-30-20-60-22" stroke="#02c27f" strokeWidth="4" strokeLinecap="round" />
                </svg>
              </span> from one screen.
            </h1>
            <p className="rise mt-6 max-w-lg text-lg font-medium text-ink/70" style={{ animationDelay: ".16s" }}>
              Orders, kitchen, online store, QR menus and a WhatsApp AI agent that sells 24/7. Built for how restaurants in Ghana really work.
            </p>
            <div className="rise mt-8 flex flex-wrap items-center gap-3" style={{ animationDelay: ".24s" }}>
              <Link href="/setup" className="btn btn-green">Start your store <ArrowRight size={18} /></Link>
              <Link href="/s/a-plus-restaurant" className="btn btn-white">See a live store</Link>
            </div>
            <div className="rise mt-8 flex flex-wrap gap-3" style={{ animationDelay: ".32s" }}>
              <div className="rounded-2xl border-2 border-ink bg-white px-4 py-2.5"><b className="text-lg">GH₵300</b><span className="ml-1 text-xs font-semibold text-ink/60">/ month</span></div>
              <div className="rounded-2xl border-2 border-ink bg-forest px-4 py-2.5 text-white"><b className="text-lg">GH₵3,000</b><span className="ml-1 text-xs font-semibold text-white/70">/ year</span><span className="ml-2 rounded-full bg-sun px-2 py-0.5 text-[10px] font-extrabold text-ink">SAVE 17%</span></div>
            </div>
          </div>

          <div className="relative">
            <div className="rise" style={{ animationDelay: ".2s" }}><PosMockup /></div>
            <div className="float absolute -left-6 -top-6 hidden rounded-2xl border-2 border-ink bg-white px-4 py-3 shadow-[4px_4px_0_#0b130f] sm:block" style={{ ["--r" as string]: "-5deg" }}>
              <p className="text-[10px] font-bold uppercase tracking-wider text-forest">New order</p>
              <p className="text-sm font-extrabold">ORD-098070 · GH₵160</p>
            </div>
            <div className="float absolute -right-3 bottom-16 hidden rounded-2xl border-2 border-ink bg-sun px-4 py-3 shadow-[4px_4px_0_#0b130f] sm:block" style={{ ["--r" as string]: "4deg", animationDelay: "-2s" }}>
              <p className="flex items-center gap-1.5 text-sm font-extrabold"><Gift size={16} /> 10% OFF unlocked</p>
            </div>
            <div className="float absolute -bottom-6 left-10 hidden items-center gap-2 rounded-full border-2 border-ink bg-leaf px-4 py-2 text-sm font-extrabold shadow-[4px_4px_0_#0b130f] sm:flex" style={{ animationDelay: "-4s" }}>
              <MessageCircle size={16} /> WhatsApp agent online
            </div>
          </div>
        </div>
      </section>

      {/* MARQUEE */}
      <div className="border-y-2 border-ink bg-forest py-4 text-white">
        <div className="marquee-track">
          {[...marquee, ...marquee].map((m, i) => (
            <span key={i} className="mx-6 flex items-center gap-6 whitespace-nowrap text-lg font-extrabold">
              {m} <span className="text-sun">✺</span>
            </span>
          ))}
        </div>
      </div>

      {/* STACKED CARDS */}
      <section className="bg-cream px-5 py-24" id="features">
        <div className="mx-auto max-w-5xl">
          <Reveal>
            <h2 className="mx-auto max-w-2xl text-center text-4xl font-extrabold tracking-tight sm:text-5xl">What&apos;s on the deck?</h2>
            <p className="mx-auto mt-4 max-w-xl text-center text-lg font-medium text-ink/65">Sell in-store, online and on WhatsApp, all from one place.</p>
          </Reveal>
          <div className="mt-14 space-y-6">
            {stack.map((s, i) => (
              <div key={s.title} id={s.id} className="sticky" style={{ top: 96 + i * 18 }}>
                <div className={`nb nb-shadow ${s.bg} grid gap-8 p-7 sm:p-10 md:grid-cols-[1.1fr_1fr]`}>
                  <div>
                    <span className="inline-flex items-center gap-2 rounded-full border-2 border-ink bg-white px-3 py-1 text-xs font-extrabold uppercase tracking-wider">
                      <s.icon size={14} /> {s.tag}
                    </span>
                    <h3 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">{s.title}</h3>
                    <p className="mt-3 max-w-md font-medium text-ink/70">{s.body}</p>
                  </div>
                  <ul className="space-y-2.5 self-center">
                    {s.points.map((p) => (
                      <li key={p} className="flex items-center gap-3 rounded-2xl border-2 border-ink bg-white px-4 py-3 font-bold">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-leaf"><Check size={14} strokeWidth={3} /></span> {p}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURE GRID */}
      <section className="bg-night px-5 py-24 text-white">
        <div className="mx-auto max-w-6xl">
          <Reveal>
            <h2 className="text-4xl font-extrabold tracking-tight sm:text-5xl">Everything in <span className="text-sun">one place.</span></h2>
            <p className="mt-3 max-w-lg font-medium text-white/60">More than a POS. SubaPOS gives you the tools to run every part of the business.</p>
          </Reveal>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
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

      {/* PRICING */}
      <section id="pricing" className="bg-cream px-5 py-24">
        <div className="mx-auto max-w-4xl">
          <Reveal><h2 className="text-center text-4xl font-extrabold tracking-tight sm:text-5xl">Simple pricing.</h2></Reveal>
          <div className="mt-12 grid gap-6 md:grid-cols-2">
            <Reveal>
              <div className="nb nb-shadow nb-lift h-full bg-white p-8">
                <p className="font-bold text-ink/60">Monthly</p>
                <p className="mt-2 text-5xl font-extrabold">GH₵300<span className="text-base font-semibold text-ink/50"> /mo</span></p>
                <ul className="mt-6 space-y-2.5 font-semibold">{["All features included", "Unlimited orders", "Cancel anytime"].map((x) => <li key={x} className="flex gap-2"><Check className="text-leaf" size={20} strokeWidth={3} />{x}</li>)}</ul>
                <Link href="/setup" className="btn btn-white mt-8 w-full">Choose monthly</Link>
              </div>
            </Reveal>
            <Reveal delay={100}>
              <div className="nb nb-shadow nb-lift relative h-full bg-forest p-8 text-white">
                <span className="absolute -top-4 right-6 rotate-3 rounded-full border-2 border-ink bg-sun px-3 py-1 text-xs font-extrabold text-ink">SAVE 17%</span>
                <p className="font-bold text-white/70">Yearly</p>
                <p className="mt-2 text-5xl font-extrabold">GH₵3,000<span className="text-base font-semibold text-white/60"> /yr</span></p>
                <ul className="mt-6 space-y-2.5 font-semibold">{["Everything in monthly", "2 months free", "Priority support"].map((x) => <li key={x} className="flex gap-2"><Check className="text-sun" size={20} strokeWidth={3} />{x}</li>)}</ul>
                <Link href="/setup" className="btn btn-sun mt-8 w-full">Choose yearly</Link>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="bg-lilac px-5 py-24">
        <div className="mx-auto max-w-3xl">
          <Reveal><h2 className="text-4xl font-extrabold tracking-tight sm:text-5xl">FAQs.</h2></Reveal>
          <div className="mt-10 space-y-3">
            {faqs.map(([q, a]) => (
              <details key={q} className="nb group bg-white px-6 py-5 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer items-center justify-between gap-4 font-extrabold">
                  {q}
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-butter text-xl transition-transform duration-300 group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 font-medium text-ink/70">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="relative overflow-hidden bg-forest px-5 py-24 text-center text-white">
        <div className="drift absolute -left-10 top-10 h-40 w-40 rounded-full bg-tangerine" />
        <div className="drift absolute -right-8 bottom-6 h-48 w-48 rounded-full bg-[#c4f23a]" style={{ animationDelay: "-4s" }} />
        <Reveal className="relative">
          <h2 className="mx-auto max-w-2xl text-4xl font-extrabold tracking-tight sm:text-6xl">Your storefront is ready when you are.</h2>
          <p className="mt-4 font-medium text-white/70">Design it. Take the order. Put the menu on the table.</p>
          <Link href="/setup" className="btn btn-sun mt-8">Get started <ArrowRight size={18} /></Link>
        </Reveal>
      </section>

      <footer className="bg-ink px-5 py-10 text-white/70">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 text-sm font-medium sm:flex-row">
          <Logo dark size={34} />
          <p>subapos.com · 0545514179 · info@clevertech.studio</p>
        </div>
      </footer>
    </main>
  );
}
