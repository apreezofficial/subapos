import type { Metadata } from "next";
import { Mail, Phone } from "lucide-react";
import Nav from "@/components/Nav";
import { FaqSection, Footer, PageHero } from "@/components/marketing";

export const metadata: Metadata = { title: "FAQ | SubaPOS", description: "Answers about hardware, offline mode, storefronts, payments and the WhatsApp AI agent." };

export default function Faq() {
  return (
    <main className="overflow-x-clip">
      <Nav />
      <PageHero tag="FAQ" title={<>Questions? <span className="text-forest">Answered.</span></>} sub="Everything you need to know before you get started." />
      <FaqSection heading={false} />
      <section className="bg-cream px-4 py-16 sm:px-5">
        <div className="nb nb-shadow mx-auto max-w-3xl bg-white p-7 text-center sm:p-10">
          <h2 className="text-2xl font-extrabold sm:text-3xl">Still have questions?</h2>
          <p className="mt-2 font-medium text-ink/65">Talk to a human. We reply fast.</p>
          <div className="mt-6 flex flex-col flex-wrap justify-center gap-3 sm:flex-row">
            <a href="tel:0545514179" className="btn btn-green"><Phone size={16} /> 0545514179</a>
            <a href="mailto:info@subapos.com" className="btn btn-white"><Mail size={16} /> info@subapos.com</a>
            <a href="mailto:info@clevertech.studio" className="btn btn-white"><Mail size={16} /> info@clevertech.studio</a>
          </div>
        </div>
      </section>
      <Footer />
    </main>
  );
}
