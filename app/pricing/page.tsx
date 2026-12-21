import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { Check } from "lucide-react";
import Nav from "@/components/Nav";
import Reveal from "@/components/Reveal";
import { Footer, PageHero, PricingSection } from "@/components/marketing";

export const metadata: Metadata = pageMeta({ title: "Pricing", description: "GH₵300 per month or GH₵3,000 per year. Everything included.", path: "/pricing" });

const included = ["Waiter & kitchen apps", "Online storefront & checkout", "QR digital menus", "Loyalty points & discount codes", "Spin-to-win game games", "Inventory & catalog", "Receipts & invoices", "Reports & analytics", "Audit logs", "Works offline", "WhatsApp AI sales agent", "Unlimited orders"];

export default function Pricing() {
  return (
    <main className="overflow-x-clip">
      <Nav />
      <PageHero tag="Pricing" title={<>One price. <span className="text-forest">Everything included.</span></>} sub="No setup fees, no per-order fees. Pay monthly or save 17% with a yearly plan." />
      <PricingSection heading={false} />
      <section className="bg-cream px-5 py-20 sm:py-24">
        <div className="mx-auto max-w-4xl">
          <Reveal><h2 className="text-center text-3xl font-semibold tracking-[-0.04em] sm:text-4xl">What&apos;s included</h2></Reveal>
          <ul className="mt-8 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
            {included.map((x) => (
              <li key={x} className="flex items-center gap-3 border-b border-ink/10 py-3 text-sm font-medium">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-mint text-forest"><Check size={14} strokeWidth={3} /></span>{x}
              </li>
            ))}
          </ul>
        </div>
      </section>
      <Footer />
    </main>
  );
}
