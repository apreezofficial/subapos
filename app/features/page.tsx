import Link from "next/link";
import type { Metadata } from "next";
import Nav from "@/components/Nav";
import { CtaSection, FeatureGrid, Footer, Marquee, PageHero, StackCards } from "@/components/marketing";

export const metadata: Metadata = { title: "Features | SubaPOS", description: "Waiter app, kitchen display, storefront, QR menus, loyalty and a WhatsApp AI agent." };

export default function Features() {
  return (
    <main className="overflow-x-clip">
      <Nav />
      <PageHero tag="Features" title={<>Everything your restaurant <span className="text-forest">needs.</span></>} sub="From the first order at the table to the last receipt of the night, SubaPOS handles it all.">
        <Link href="/setup" className="btn btn-green">Start your store</Link>
        <Link href="/pricing" className="btn btn-white">See pricing</Link>
      </PageHero>
      <Marquee />
      <StackCards />
      <FeatureGrid />
      <CtaSection title="Ready to see it in action?" secondary={{ href: "/s/a-plus-restaurant", label: "Open a live store" }} />
      <Footer />
    </main>
  );
}
