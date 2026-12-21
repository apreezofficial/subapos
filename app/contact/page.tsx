import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Nav from "@/components/Nav";
import { Footer, PageHero } from "@/components/marketing";
import { Mail, Phone } from "lucide-react";

export const metadata: Metadata = pageMeta({ title: "Contact", description: "Talk to a real person about PastaPOS for your restaurant.", path: "/contact" });

export default function Contact() {
  return (
    <main className="overflow-x-clip">
      <Nav />
      <PageHero tag="Contact" title={<>Talk to a <span className="text-forest">real person.</span></>} sub="Tell us about your restaurant and we will help you set it up." />
      <section className="bg-white px-5 pb-20">
        <div className="mx-auto grid max-w-4xl gap-x-12 gap-y-10 sm:grid-cols-2">
          <div>
            <span className="flex size-10 items-center justify-center rounded-lg bg-mint text-forest"><Phone size={20} /></span>
            <h2 className="mt-4 text-lg font-semibold tracking-tight">Call or WhatsApp</h2>
            <a href="tel:0545514179" className="mt-1 block text-xl font-semibold underline decoration-ink/30 underline-offset-4">0545514179</a>
            <p className="mt-1 text-sm text-ink/60">Call during working hours.</p>
          </div>
          <div>
            <span className="flex size-10 items-center justify-center rounded-lg bg-mint text-forest"><Mail size={20} /></span>
            <h2 className="mt-4 text-lg font-semibold tracking-tight">Email</h2>
            <a href="mailto:info@pastapos.com" className="mt-1 block text-xl font-semibold underline decoration-ink/30 underline-offset-4">info@pastapos.com</a>
            <p className="mt-1 text-sm text-ink/60">We reply within one working day.</p>
          </div>
        </div>
      </section>
      <Footer />
    </main>
  );
}
