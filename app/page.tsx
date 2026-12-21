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

      <section className="relative isolate flex min-h-[100svh] snap-start items-center justify-center overflow-hidden bg-white px-5 pb-24 pt-28 text-center md:min-h-[820px]">
        <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden bg-white">
          <div className="hero-pan absolute -inset-[3%] bg-cover bg-center grayscale" style={{ backgroundImage: 'url("https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&fm=jpg&q=75&w=2200")' }} />
          <div className="absolute inset-0 bg-gradient-to-b from-white/75 via-white/65 to-white" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(230,243,236,0.55),transparent_70%)]" />
        </div>
        <div className="relative z-10 mx-auto -mt-8 max-w-[960px]">
          <p className="rise text-xs font-semibold uppercase tracking-[0.22em] text-forest">Built for restaurants in Ghana</p>
          <h1 className="rise mt-5 text-balance text-[clamp(2.7rem,6.6vw,5.7rem)] font-semibold leading-[0.98] tracking-[-0.065em]" style={{ animationDelay: ".06s" }}>
            Run your whole restaurant <span className="md:block">from one screen.</span>
          </h1>
          <p className="rise mx-auto mt-6 max-w-xl text-base leading-7 text-ink/70 md:text-lg" style={{ animationDelay: ".12s" }}>
            Orders, kitchen, online store, QR codes and a WhatsApp AI agent that sells 24/7. Built for how restaurants in Ghana really work.
          </p>
          <div className="rise mt-8 flex flex-wrap items-center justify-center gap-6" style={{ animationDelay: ".18s" }}>
            <Link href="/setup" className="group inline-flex h-12 items-center gap-3 rounded-md bg-forest px-6 text-sm font-medium text-white shadow-sm transition-colors hover:bg-forest-deep">Start your store <ArrowRight size={15} className="transition-transform group-hover:translate-x-1" /></Link>
            <Link href="/how-it-works" className="inline-flex h-12 items-center text-sm font-medium underline decoration-ink/35 underline-offset-4 transition-colors hover:decoration-ink">See how it works</Link>
          </div>
          <p className="rise mt-6 text-sm text-ink/60" style={{ animationDelay: ".24s" }}>GH₵300 a month, or GH₵3,000 a year. Everything included.</p>
        </div>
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
