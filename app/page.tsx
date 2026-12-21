import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import Nav from "@/components/Nav";
import SnapScroll from "@/components/SnapScroll";
import { CtaSection, FaqSection, FeatureGrid, Footer, PricingSection, StackCards } from "@/components/marketing";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default function Home() {
  return (
    <main className="overflow-x-clip bg-white text-ink">
      <Nav />
      <SnapScroll />

      <section className="relative isolate snap-start overflow-hidden bg-white px-5 pb-20 pt-32 text-center sm:pb-28 sm:pt-44">
        <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,#e6f3ec_0%,rgba(255,255,255,0)_65%)]" />
        <div className="mx-auto max-w-5xl">
          <p className="rise text-xs font-semibold uppercase tracking-[0.2em] text-forest">Built for restaurants in Ghana</p>
          <h1 className="rise mt-5 text-balance text-[clamp(2.6rem,6vw,5rem)] font-semibold leading-[0.98] tracking-[-0.06em]" style={{ animationDelay: ".06s" }}>
            Run your whole restaurant <span className="md:block">from one screen.</span>
          </h1>
          <p className="rise mx-auto mt-6 max-w-xl text-base leading-7 text-ink/65 md:text-lg" style={{ animationDelay: ".12s" }}>
            Orders, kitchen, online store, QR codes and a WhatsApp AI agent that sells 24/7. Built for how restaurants in Ghana really work.
          </p>
          <div className="rise mt-8 flex flex-wrap items-center justify-center gap-6" style={{ animationDelay: ".18s" }}>
            <Link href="/setup" className="group inline-flex h-12 items-center gap-3 rounded-md bg-forest px-6 text-sm font-medium text-white transition-colors hover:bg-forest-deep">Start your store <ArrowRight size={15} className="transition-transform group-hover:translate-x-1" /></Link>
            <Link href="/how-it-works" className="inline-flex h-12 items-center text-sm font-medium underline decoration-ink/30 underline-offset-4 transition-colors hover:decoration-ink">See how it works</Link>
          </div>
          <p className="rise mt-6 text-sm text-ink/55" style={{ animationDelay: ".24s" }}>GH₵300 a month, or GH₵3,000 a year. Everything included.</p>
        </div>
        <ul className="rise mx-auto mt-14 grid max-w-3xl gap-x-8 gap-y-3 text-sm font-medium text-ink/65 sm:grid-cols-3" style={{ animationDelay: ".3s" }}>
          <li>Runs on any phone, tablet or laptop</li>
          <li>Mobile money and card, paid first</li>
          <li>Keeps selling when the internet drops</li>
        </ul>
      </section>

      <StackCards id="features" />
      <FeatureGrid />
      <PricingSection id="pricing" />
      <FaqSection id="faq" limit={5} />
      <CtaSection />
      <Footer />
    </main>
  );
}
