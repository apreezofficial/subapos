import Link from "next/link";
import { ArrowRight, Bot, ChefHat, QrCode, Check, Store } from "lucide-react";
import Logo from "./Logo";
import Reveal from "./Reveal";
import { Rings, Scribble, Waves } from "./Draw";
import FeatureCards from "./FeatureCards";

export const marquee = ["Kitchen app", "Waiter app", "QR codes", "Online checkout", "Spin-to-win games", "WhatsApp AI agent", "Loyalty points", "Works offline", "Receipts & invoices", "Audit logs"];

export const stack = [
  {
    tag: "In-store", title: "Take orders. Fire the kitchen.",
    body: "Waiters take orders at the table, the kitchen sees them instantly, and the ready screen keeps everyone in sync. No shouting. No lost tickets.",
    points: ["Waiter app for table orders", "Real-time kitchen display", "Ready / picking screen", "Shifts & performance tracking"],
    icon: ChefHat,
  },
  {
    tag: "Storefront", id: "storefront", title: "Your own branded website.",
    body: "Upload a logo, set a header, pick a colour. Your online store is live in minutes, with checkout, loyalty points, discount codes and live order tracking.",
    points: ["Logo, header, colour & font builder", "Pickup & delivery checkout", "Points and discount codes", "Live order tracking for customers"],
    icon: Store,
  },
  {
    tag: "Digital menu", title: "Scan. Browse. Order.",
    body: "Print a QR code for every table. Guests scan, browse your menu and order, right from their phone.",
    points: ["Per-table QR codes", "Mobile-first ordering", "Works with your storefront", "Prints in one click"],
    icon: QrCode,
  },
  {
    tag: "WhatsApp", title: "An AI that sells while you sleep.",
    body: "Your AI sales agent answers customer questions and takes orders on WhatsApp and your website, 24/7. In your tone, from your menu.",
    points: ["Takes orders automatically", "Answers questions instantly", "Syncs to your kitchen", "24/7, no extra staff"],
    icon: Bot,
  },
];

export const faqs = [
  ["Do I need special hardware?", "No. PastaPOS runs in the browser on any tablet, phone or laptop. Pair it with a receipt printer and card reader if you like."],
  ["What happens when the internet drops?", "Sales keep going. PastaPOS stores them on the device and syncs automatically when you're back online."],
  ["Can customers order from their phones?", "Yes. Your storefront and table QR codes take orders with live tracking. Each order is paid first, so the kitchen never prepares food that isn't paid for."],
  ["How does the WhatsApp AI agent work?", "It reads your menu and prices, answers customer questions and takes orders on WhatsApp, then sends them straight to your kitchen."],
  ["Is there a contract?", "No. Pay monthly (GH₵300) or yearly (GH₵3,000) and save 17%. Cancel anytime."],
  ["Can I use my own logo and colours?", "Yes. The storefront builder lets you upload a logo, pick a header image, a primary colour and a heading font, then publish in one click."],
  ["Which payment methods are supported?", "Online and QR orders are paid up front by mobile money or card, and only paid orders reach your kitchen. At the counter, a cashier can also take cash during an open shift."],
];

/** Hero for inner pages: small label, one big tight heading, a muted line. */
export function PageHero({ tag, title, sub, children }: { tag: string; title: React.ReactNode; sub: string; children?: React.ReactNode }) {
  return (
    <section className="bg-white px-5 pb-14 pt-32 text-center sm:pb-20 sm:pt-40">
      <div className="mx-auto max-w-3xl">
        <p className="rise text-xs font-semibold uppercase tracking-[0.2em] text-forest">{tag}</p>
        <h1 className="rise mt-4 text-balance text-4xl font-semibold leading-[1.02] tracking-[-0.05em] sm:text-6xl" style={{ animationDelay: ".06s" }}>{title}</h1>
        <p className="rise mx-auto mt-5 max-w-xl text-base leading-7 text-ink/65 sm:text-lg" style={{ animationDelay: ".12s" }}>{sub}</p>
        {children && <div className="rise mt-8 flex flex-wrap items-center justify-center gap-4" style={{ animationDelay: ".18s" }}>{children}</div>}
      </div>
    </section>
  );
}

/** A quiet line of what is included (replaces the old scrolling strip). */
export function Marquee() {
  return (
    <div className="border-y border-ink/10 bg-white px-5 py-5">
      <p className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm font-medium text-ink/55">
        {marquee.map((m) => <span key={m}>{m}</span>)}
      </p>
    </div>
  );
}

export function StackCards({ id }: { id?: string }) {
  return (
    <section className="relative overflow-hidden bg-white px-5 py-14 sm:py-24" id={id}>
      <Rings className="-left-16 -top-16 h-72 w-72 rotate-180 sm:h-[26rem] sm:w-[26rem]" />
      <div className="relative mx-auto max-w-6xl">
        <Reveal>
          <h2 className="mx-auto max-w-2xl text-balance text-center text-3xl font-semibold tracking-[-0.045em] sm:text-5xl">Sell in-store, online and on <Scribble>WhatsApp.</Scribble></h2>
          <p className="mx-auto mt-4 max-w-xl text-center text-base leading-7 text-ink/65 sm:text-lg">One place for every order.</p>
        </Reveal>
        <div className="mt-14 divide-y divide-ink/10 border-y border-ink/10">
          {stack.map((s) => (
            <div key={s.title} id={"id" in s ? s.id : undefined} className="grid scroll-mt-24 gap-8 py-10 md:grid-cols-[1fr_1fr] md:gap-14 md:py-14">
              <div>
                <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-forest"><s.icon size={14} /> {s.tag}</span>
                <h3 className="mt-3 text-2xl font-semibold tracking-[-0.03em] sm:text-4xl">{s.title}</h3>
                <p className="mt-3 max-w-md text-base leading-7 text-ink/65">{s.body}</p>
              </div>
              <ul className="space-y-3 self-center">
                {s.points.map((p) => (
                  <li key={p} className="flex items-center gap-3 text-base font-medium">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-mint text-forest"><Check size={14} strokeWidth={3} /></span> {p}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FeatureGrid() {
  return (
    <section className="relative overflow-hidden bg-cream py-14 sm:py-24">
      <Waves className="top-0 h-40 sm:h-56" />
      <div className="relative mx-auto max-w-6xl px-5 md:px-10">
        <Reveal>
          <h2 className="max-w-xl text-balance text-3xl font-semibold tracking-[-0.045em] sm:text-5xl">Built for the <Scribble>whole floor.</Scribble></h2>
          <p className="mt-3 max-w-lg text-base leading-7 text-ink/65 sm:text-lg">From the table to the kitchen to the customer&apos;s phone.</p>
        </Reveal>
        <FeatureCards />
      </div>
    </section>
  );
}

export function PricingSection({ id, heading = true }: { id?: string; heading?: boolean }) {
  const plans = [
    { name: "Monthly", price: "GH₵300", per: "/month", note: "Cancel anytime", items: ["All features included", "Unlimited orders", "Cancel anytime"], cta: "Choose monthly", featured: false },
    { name: "Yearly", price: "GH₵3,000", per: "/year", note: "Save 17%", items: ["Everything in monthly", "2 months free", "Priority support"], cta: "Choose yearly", featured: true },
  ];
  return (
    <section id={id} className="relative overflow-hidden bg-white px-5 py-14 sm:py-24">
      <Rings className="-bottom-20 -right-20 h-72 w-72 sm:h-[26rem] sm:w-[26rem]" />
      <div className="relative mx-auto max-w-4xl">
        {heading && (
          <Reveal>
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-balance text-3xl font-semibold tracking-[-0.045em] sm:text-5xl">One price. <Scribble>No surprises.</Scribble></h2>
              <p className="mt-3 text-base leading-7 text-ink/65 sm:text-lg">Everything is included. Pay monthly, or save with a year.</p>
            </div>
          </Reveal>
        )}
        <div className="mt-10 grid divide-y divide-ink/10 border-y border-ink/10 md:grid-cols-2 md:divide-x md:divide-y-0">
          {plans.map((p) => (
            <article key={p.name} className={`flex flex-col p-6 md:p-8 ${p.featured ? "bg-cream" : "bg-white"}`}>
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-xl font-semibold tracking-tight">{p.name}</h3>
                <span className="text-xs font-semibold text-forest">{p.note}</span>
              </div>
              <p className="mt-4 text-4xl font-semibold tracking-[-0.04em] sm:text-5xl">{p.price}<span className="text-base font-normal text-ink/55"> {p.per}</span></p>
              <ul className="mt-6 space-y-2.5 text-sm font-medium">
                {p.items.map((x) => <li key={x} className="flex items-center gap-2.5"><Check className="text-forest" size={16} strokeWidth={3} />{x}</li>)}
              </ul>
              <Link href="/setup" className={`mt-8 inline-flex h-11 items-center justify-center rounded-md px-5 text-sm font-medium transition-colors ${p.featured ? "bg-forest text-white hover:bg-forest-deep" : "border border-ink/15 bg-white hover:bg-ink/5"}`}>{p.cta}</Link>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FaqSection({ id, limit, heading = true }: { id?: string; limit?: number; heading?: boolean }) {
  return (
    <section id={id} className="bg-cream px-5 py-14 sm:py-24">
      <div className="mx-auto max-w-3xl">
        {heading && <Reveal><h2 className="text-balance text-3xl font-semibold tracking-[-0.045em] sm:text-5xl">Questions, <Scribble>answered.</Scribble></h2></Reveal>}
        <div className="mt-8 divide-y divide-ink/10 border-y border-ink/10 sm:mt-10">
          {faqs.slice(0, limit).map(([q, a]) => (
            <details key={q} className="group py-5 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer items-center justify-between gap-4 text-base font-semibold">
                {q}
                <span className="text-xl font-normal text-ink/50 transition-transform duration-200 group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 text-base leading-7 text-ink/65">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function CtaSection({ title = "Your storefront is ready when you are.", secondary }: { title?: string; secondary?: { href: string; label: string } }) {
  return (
    <section className="bg-white px-5 py-20 text-center sm:py-28">
      <Reveal>
        <h2 className="mx-auto max-w-2xl text-balance text-3xl font-semibold tracking-[-0.045em] sm:text-6xl">{title}</h2>
        <p className="mt-4 text-base leading-7 text-ink/65 sm:text-lg">Design it. Take the order. Put the menu on the table.</p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-6">
          <Link href="/setup" className="group inline-flex h-12 items-center gap-3 rounded-md bg-forest px-6 text-sm font-medium text-white transition-colors hover:bg-forest-deep">Get started <ArrowRight size={15} className="transition-transform group-hover:translate-x-1" /></Link>
          {secondary && <Link href={secondary.href} className="text-sm font-medium underline decoration-ink/30 underline-offset-4 hover:decoration-ink">{secondary.label}</Link>}
        </div>
      </Reveal>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-ink/10 bg-white px-5 py-14 text-ink/65">
      <div className="mx-auto grid max-w-6xl gap-10 text-sm sm:grid-cols-[1.4fr_1fr_1fr] md:px-5">
        <div>
          <Logo size={30} />
          <p className="mt-4 max-w-xs leading-6">The all-in-one POS for restaurants in Ghana. Sell in-store, online and on WhatsApp.</p>
        </div>
        <div className="space-y-2.5">
          <p className="font-semibold text-ink">Product</p>
          <Link className="block hover:text-ink" href="/features">Features</Link>
          <Link className="block hover:text-ink" href="/storefront">Storefront</Link>
          <Link className="block hover:text-ink" href="/pricing">Pricing</Link>
          <Link className="block hover:text-ink" href="/how-it-works">How it works</Link>
          <Link className="block hover:text-ink" href="/security">Security</Link>
          <Link className="block hover:text-ink" href="/faq">FAQ</Link>
          <Link className="block hover:text-ink" href="/contact">Contact</Link>
        </div>
        <div className="space-y-2.5">
          <p className="font-semibold text-ink">Contact</p>
          <a className="block hover:text-ink" href="tel:0545514179">0545514179</a>
          <a className="block break-all hover:text-ink" href="mailto:info@pastapos.com">info@pastapos.com</a>
        </div>
      </div>
      <p className="mx-auto mt-10 max-w-6xl border-t border-ink/10 pt-6 text-xs md:px-5">&copy; {new Date().getFullYear()} PastaPOS. All rights reserved.</p>
    </footer>
  );
}
