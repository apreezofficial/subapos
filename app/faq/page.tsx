import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { Mail, Phone } from "lucide-react";
import Nav from "@/components/Nav";
import { FaqSection, Footer, PageHero } from "@/components/marketing";
import { Card } from "@/components/ui/card";

export const metadata: Metadata = pageMeta({ title: "FAQ", description: "Answers about hardware, offline mode, storefronts, payments and the WhatsApp AI agent.", path: "/faq" });

export default function Faq() {
  return (
    <main className="overflow-x-clip">
      <Nav />
      <PageHero tag="FAQ" title={<>Questions? <span className="text-forest">Answered.</span></>} sub="Everything you need to know before you get started." />
      <FaqSection heading={false} />
      <section className="bg-cream px-4 py-16 sm:px-5">
        <Card className="mx-auto max-w-3xl p-7 text-center sm:p-10 p-4">
          <h2 className="text-2xl font-extrabold sm:text-3xl">Still have questions?</h2>
          <p className="mt-2 font-medium text-ink/75">Talk to a human. We reply fast.</p>
          <div className="mt-6 flex flex-col flex-wrap justify-center gap-3 sm:flex-row">
            <a href="tel:0545514179" className="btn btn-green"><Phone size={16} /> 0545514179</a>
            <a href="mailto:info@pastapos.com" className="btn btn-white"><Mail size={16} /> info@pastapos.com</a>
          </div>
        </Card>
      </section>
      <Footer />
    </main>
  );
}
