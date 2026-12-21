import Link from "next/link";
import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Nav from "@/components/Nav";
import SnapScroll from "@/components/SnapScroll";
import FeatureSection from "@/components/FeatureSection";
import { CtaSection, Footer, PageHero } from "@/components/marketing";
import { BuilderMock, OnlineMock, QrMock } from "@/components/mockups";

export const metadata: Metadata = pageMeta({ title: "Storefront", description: "Build a branded online store in minutes, then take orders online.", path: "/storefront" });

export default function Storefront() {
  return (
    <main className="overflow-x-clip">
      <Nav />
      <SnapScroll />
      <PageHero tag="Storefront" title={<>Your own branded <span className="text-forest">website.</span></>} sub="Design it in minutes, then take orders online. No developer needed.">
        <Link href="/setup" className="inline-flex h-11 items-center rounded-md bg-forest px-5 text-sm font-medium text-white hover:bg-forest-deep">Build my store</Link>
        <Link href="/s/a-plus-restaurant" className="text-sm font-medium underline decoration-ink/30 underline-offset-4 hover:decoration-ink">See a live store</Link>
      </PageHero>
      <FeatureSection tag="Builder" title="Design it in four clicks." sub="Logo. Header. Colour. Type." body="Upload your logo, pick a header photo, choose a primary colour and a heading font. See every change live, then publish." points={["Live preview", "Logo & header", "Brand color", "Heading fonts"]} bg="bg-cream" mock={<BuilderMock />} />
      <FeatureSection tag="For customers" title="Order, pay, track." sub="A checkout that just works." body="Customers browse your menu, add extras, use points or a discount code, and follow the order from placed to picked up." points={["Pickup & delivery", "Points & codes", "Live tracking", "Spin-to-win game rewards"]} bg="bg-sky" flip mock={<OnlineMock />} />
      <FeatureSection tag="At the table" title="One QR for every table." sub="Same store, zero friction." body="Print a QR per table. Guests scan and order from your storefront, and the order lands on the kitchen screen." points={["Per-table QR", "Photo-first menu", "Kitchen sync", "Print ready"]} bg="bg-butter" mock={<QrMock />} />
      <CtaSection title="Launch your storefront today." secondary={{ href: "/pricing", label: "See pricing" }} />
      <Footer />
    </main>
  );
}
