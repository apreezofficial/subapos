import { DotPattern } from "@/components/ui/dot-pattern";
import { AnimatedGradientText } from "@/components/ui/animated-gradient-text";
import { Button } from "@/components/ui/button";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import Nav from "@/components/Nav";
import HeroDemo from "@/components/HeroDemo";
import { CtaSection, FaqSection, FeatureGrid, Footer, Marquee, PricingSection, StackCards } from "@/components/marketing";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default function Home() {
  return (
    <main className="overflow-x-clip">
      <Nav />

      <section className="relative bg-butter pb-20 pt-28 sm:pb-24 sm:pt-36">
        <DotPattern className="absolute inset-0 -z-0 text-ink/[0.07] [mask-image:radial-gradient(ellipse_at_center,white,transparent_75%)]" width={22} height={22} cr={1} />
        <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-cream to-transparent" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
          <div className="min-w-0">
            <div className="rise mb-6 inline-flex"><AnimatedGradientText className="!rounded-full border border-ink/10 bg-white px-4 py-1.5 text-sm font-semibold shadow-sm">🇬🇭 Built for restaurants in Ghana</AnimatedGradientText></div>
            <h1 className="rise text-[2.5rem] font-extrabold leading-[1.04] tracking-tight sm:text-6xl lg:text-[4.4rem]">
              Run your whole <span className="relative inline-block">restaurant
                <svg className="absolute -inset-x-3 -inset-y-2 h-[calc(100%+1rem)] w-[calc(100%+1.5rem)]" viewBox="0 0 320 90" fill="none" preserveAspectRatio="none">
                  <path className="draw" d="M300 20C250-6 40-2 14 36c-14 28 70 50 160 48 100-2 150-30 140-58-4-12-30-20-60-22" stroke="#02c27f" strokeWidth="4" strokeLinecap="round" />
                </svg>
              </span> from one screen.
            </h1>
            <p className="rise mt-6 max-w-lg text-base font-medium text-ink/70 sm:text-lg" style={{ animationDelay: ".1s" }}>
              Orders, kitchen, online store, QR menus and a WhatsApp AI agent that sells 24/7. Built for how restaurants in Ghana really work.
            </p>
            <div className="rise mt-8 flex flex-wrap items-center gap-3" style={{ animationDelay: ".2s" }}>
              <Button asChild size="lg" className="h-12 w-full rounded-xl px-6 text-base sm:w-auto"><Link href="/setup">Start your store <ArrowRight size={18} /></Link></Button>
              <Button asChild variant="outline" size="lg" className="h-12 w-full rounded-xl bg-white px-6 text-base sm:w-auto"><Link href="/s/a-plus-restaurant">See a live store</Link></Button>
            </div>
            <div className="rise mt-8 flex flex-wrap gap-3" style={{ animationDelay: ".3s" }}>
              <div className="rounded-2xl border-2 border-ink bg-white px-4 py-2.5"><b className="text-lg">GH₵300</b><span className="ml-1 text-xs font-semibold text-ink/60">/ month</span></div>
              <div className="rounded-2xl border-2 border-ink bg-forest px-4 py-2.5 text-white"><b className="text-lg">GH₵3,000</b><span className="ml-1 text-xs font-semibold text-white/70">/ year</span><span className="ml-2 rounded-full bg-sun px-2 py-0.5 text-[10px] font-extrabold text-ink">SAVE 17%</span></div>
            </div>
          </div>

          <div className="relative mt-4 min-w-0 lg:mt-0">
            <div className="rise" style={{ animationDelay: ".2s" }}><HeroDemo /></div>
          </div>
        </div>
      </section>

      <Marquee />
      <StackCards id="features" />
      <FeatureGrid />
      <PricingSection id="pricing" />
      <FaqSection id="faq" limit={5} />
      <CtaSection />
      <Footer />
    </main>
  );
}
