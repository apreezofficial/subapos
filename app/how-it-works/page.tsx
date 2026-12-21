import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Nav from "@/components/Nav";
import { Footer, PageHero } from "@/components/marketing";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export const metadata: Metadata = pageMeta({ title: "How it works", description: "Set up PastaPOS in an afternoon: add your tables and menu, invite your staff, and take your first order.", path: "/how-it-works" });

const STEPS = [
  ["Sign up and set up your restaurant", "Tell us your restaurant's name and type. Choose whether to start with a sample menu."],
  ["Add your tables and your dishes", "Type how many tables you have. Add your dishes with a name, a price and a photo."],
  ["Invite your staff", "Send each person a link. Cashiers, cooks and pickup staff each see only what their job needs."],
  ["Open your cash drawer and take an order", "Start the drawer when your shift begins. Take the order, take the payment, and the kitchen sees it straight away."],
  ["Share your online page", "Customers order from your page or scan a QR code on the table. They pay with mobile money or card."],
];

export default function HowItWorks() {
  return (
    <main className="overflow-x-clip">
      <Nav />
      <PageHero tag="How it works" title={<>From sign-up to your first order, <span className="text-forest">in five steps.</span></>} sub="No technical skills needed. Each step tells you exactly what to press." />
      <section className="bg-cream px-4 pb-16 sm:px-5">
        <ol className="mx-auto grid max-w-4xl gap-4">
          {STEPS.map(([t, d], i) => (
            <li key={t}>
              <Card className="flex gap-5 p-5 sm:p-6">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-forest text-lg font-extrabold text-white">{i + 1}</span>
                <div><h2 className="text-lg font-extrabold">{t}</h2><p className="mt-1 font-medium text-ink/75">{d}</p></div>
              </Card>
            </li>
          ))}
        </ol>
        <div className="mx-auto mt-10 flex max-w-4xl flex-wrap gap-3">
          <Button asChild size="lg" className="h-12 rounded-xl px-6"><Link href="/setup">Start your store</Link></Button>
          <Button asChild variant="outline" size="lg" className="h-12 rounded-xl bg-white px-6"><Link href="/s/a-plus-restaurant">See a live store</Link></Button>
        </div>
      </section>
      <Footer />
    </main>
  );
}
