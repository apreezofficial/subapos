import type { Metadata } from "next";
import { DEMO_STORE_URL } from "@/lib/site";
import { pageMeta } from "@/lib/seo";
import Nav from "@/components/Nav";
import { Footer, PageHero } from "@/components/marketing";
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
      <section className="bg-white px-5 pb-20">
        <ol className="mx-auto max-w-3xl divide-y divide-ink/10 border-y border-ink/10">
          {STEPS.map(([t, d], i) => (
            <li key={t}>
              <div className="flex gap-5 py-6">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-mint text-sm font-semibold text-forest">{i + 1}</span>
                <div><h2 className="text-lg font-semibold tracking-tight">{t}</h2><p className="mt-1 leading-7 text-ink/65">{d}</p></div>
              </div>
            </li>
          ))}
        </ol>
        <div className="mx-auto mt-10 flex max-w-3xl flex-wrap items-center gap-6">
          <Button asChild size="lg" className="h-12 rounded-md px-6"><Link href="/setup">Start your store</Link></Button>
          <Link href={DEMO_STORE_URL} className="text-sm font-medium underline decoration-ink/30 underline-offset-4 hover:decoration-ink">See a live store</Link>
        </div>
      </section>
      <Footer />
    </main>
  );
}
