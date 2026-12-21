import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { Mail, Phone } from "lucide-react";
import Nav from "@/components/Nav";
import { FaqSection, Footer, PageHero } from "@/components/marketing";

export const metadata: Metadata = pageMeta({ title: "FAQ", description: "Answers about hardware, offline mode, storefronts, payments and the WhatsApp AI agent.", path: "/faq" });

export default function Faq() {
  return (
    <main className="overflow-x-clip">
      <Nav />
      <PageHero tag="FAQ" title={<>Questions? <span className="text-forest">Answered.</span></>} sub="Everything you need to know before you get started." />
      <FaqSection heading={false} />
      <section className="bg-white px-5 py-20">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">Still have questions?</h2>
          <p className="mt-2 text-ink/65">Talk to a human. We reply fast.</p>
          <div className="mt-6 flex flex-col flex-wrap justify-center gap-3 sm:flex-row">
            <a href="tel:0545514179" className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-forest px-5 text-sm font-medium text-white hover:bg-forest-deep"><Phone size={16} /> 0545514179</a>
            <a href="mailto:info@pastapos.com" className="inline-flex h-11 items-center justify-center gap-2 rounded-md border border-ink/15 px-5 text-sm font-medium hover:bg-ink/5"><Mail size={16} /> info@pastapos.com</a>
          </div>
        </div>
      </section>
      <Footer />
    </main>
  );
}
