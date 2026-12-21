import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Nav from "@/components/Nav";
import { Footer, PageHero } from "@/components/marketing";
import { Card } from "@/components/ui/card";
import { Mail, Phone } from "lucide-react";

export const metadata: Metadata = pageMeta({ title: "Contact", description: "Talk to a real person about PastaPOS for your restaurant.", path: "/contact" });

export default function Contact() {
  return (
    <main className="overflow-x-clip">
      <Nav />
      <PageHero tag="Contact" title={<>Talk to a <span className="text-forest">real person.</span></>} sub="Tell us about your restaurant and we will help you set it up." />
      <section className="bg-cream px-4 pb-16 sm:px-5">
        <div className="mx-auto grid max-w-4xl gap-4 sm:grid-cols-2">
          <Card className="gap-3 p-6">
            <Phone size={26} className="text-forest" />
            <h2 className="text-lg font-extrabold">Call or WhatsApp</h2>
            <a href="tel:0545514179" className="text-xl font-extrabold underline">0545514179</a>
            <p className="text-sm font-medium text-ink/70">Call during working hours.</p>
          </Card>
          <Card className="gap-3 p-6">
            <Mail size={26} className="text-forest" />
            <h2 className="text-lg font-extrabold">Email</h2>
            <a href="mailto:info@pastapos.com" className="text-xl font-extrabold underline">info@pastapos.com</a>
            <p className="text-sm font-medium text-ink/70">We reply within one working day.</p>
          </Card>
        </div>
      </section>
      <Footer />
    </main>
  );
}
