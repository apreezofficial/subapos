import Link from "next/link";
import type { Metadata } from "next";
import { Gift, Palette, QrCode, ShoppingBag, Truck, Upload, Type, Image as ImageIcon } from "lucide-react";
import Nav from "@/components/Nav";
import Reveal from "@/components/Reveal";
import { CtaSection, Footer, PageHero } from "@/components/marketing";

export const metadata: Metadata = { title: "Storefront | SubaPOS", description: "Build a branded online store with checkout, QR menus, loyalty points and live order tracking." };

const steps = [
  [Upload, "Upload a logo", "Drop in your logo. It shows on your store, receipts and QR menus.", "bg-tangerine"],
  [ImageIcon, "Set the header", "Pick a mouth-watering header image for the top of your store.", "bg-sun"],
  [Palette, "Choose a color", "One primary color themes every button and highlight.", "bg-grape"],
  [Type, "Pick your type", "Modern, classic or mono headings to match your brand.", "bg-leaf"],
] as const;

const perks = [
  [ShoppingBag, "Online checkout", "Pickup or delivery, with notes and payment options.", "bg-lilac"],
  [Truck, "Live order tracking", "Customers watch Placed, Preparing, Ready, Picked up.", "bg-butter"],
  [Gift, "Points, codes & games", "Loyalty points, discount codes and the Spin-It wheel.", "bg-blush"],
  [QrCode, "Digital menu (QR)", "A QR code for every table that opens your store.", "bg-sky"],
] as const;

export default function Storefront() {
  return (
    <main className="overflow-x-clip">
      <Nav />
      <PageHero tag="Storefront" title={<>Your own branded <span className="text-forest">website.</span></>} sub="Design it in minutes, then take orders online. No developer needed.">
        <Link href="/setup" className="btn btn-green">Build my store</Link>
        <Link href="/s/a-plus-restaurant" className="btn btn-white">See a live store</Link>
      </PageHero>

      <section className="bg-cream px-4 py-16 sm:px-5 sm:py-24">
        <div className="mx-auto max-w-5xl">
          <Reveal><h2 className="text-center text-3xl font-extrabold tracking-tight sm:text-5xl">Four steps. Live.</h2></Reveal>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map(([Icon, t, d, bg], i) => (
              <Reveal key={t} delay={i * 80}>
                <div className="nb nb-shadow nb-lift h-full bg-white p-6">
                  <span className={`flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-ink ${bg}`}><Icon size={22} /></span>
                  <p className="mt-4 text-xs font-extrabold uppercase tracking-widest text-ink/40">Step {i + 1}</p>
                  <h3 className="mt-1 text-xl font-extrabold">{t}</h3>
                  <p className="mt-2 text-sm font-medium text-ink/65">{d}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-night px-4 py-16 text-white sm:px-5 sm:py-24">
        <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-2">
          <Reveal>
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-5xl">More than a menu. <span className="text-sun">A real shop.</span></h2>
            <p className="mt-4 max-w-md font-medium text-white/60">Everything customers need to order, pay and track, all under your brand.</p>
          </Reveal>
          <div className="grid gap-4 sm:grid-cols-2">
            {perks.map(([Icon, t, d, bg], i) => (
              <Reveal key={t} delay={i * 80}>
                <div className={`nb h-full p-5 text-ink ${bg}`}>
                  <Icon size={24} />
                  <h3 className="mt-3 font-extrabold">{t}</h3>
                  <p className="mt-1 text-sm font-medium text-ink/70">{d}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <CtaSection title="Launch your storefront today." secondary={{ href: "/pricing", label: "See pricing" }} />
      <Footer />
    </main>
  );
}
