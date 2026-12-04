import type { Metadata } from "next";
import { Check } from "lucide-react";
import Nav from "@/components/Nav";
import Reveal from "@/components/Reveal";
import { CtaSection, FaqSection, Footer, PageHero, PricingSection } from "@/components/marketing";

export const metadata: Metadata = { title: "Pricing | SubaPOS", description: "GH₵300 per month or GH₵3,000 per year. Everything included." };

const included = ["Waiter & kitchen apps", "Online storefront & checkout", "QR digital menus", "Loyalty points & discount codes", "Spin-It games", "Inventory & catalog", "Receipts & invoices", "Reports & analytics", "Audit logs", "Works offline", "WhatsApp AI sales agent", "Unlimited orders"];

export default function Pricing() {
  return (
    <main className="overflow-x-clip">
      <Nav />
      <PageHero tag="Pricing" title={<>One price. <span className="text-forest">Everything included.</span></>} sub="No setup fees, no per-order fees. Pay monthly or save 17% with a yearly plan." />
      <PricingSection heading={false} />
      <section className="bg-butter px-4 py-16 sm:px-5 sm:py-20">
        <div className="mx-auto max-w-4xl">
          <Reveal><h2 className="text-center text-3xl font-extrabold tracking-tight sm:text-4xl">What&apos;s included</h2></Reveal>
          <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {included.map((x) => (
              <li key={x} className="flex items-center gap-3 rounded-2xl border-2 border-ink bg-white px-4 py-3 text-sm font-bold">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-leaf"><Check size={14} strokeWidth={3} /></span>{x}
              </li>
            ))}
          </ul>
        </div>
      </section>
      <FaqSection limit={4} />
      <CtaSection title="Start selling with SubaPOS." />
      <Footer />
    </main>
  );
}
