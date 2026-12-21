import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Nav from "@/components/Nav";
import { Footer, PageHero } from "@/components/marketing";
import { ShieldCheck, KeyRound, Receipt, Users } from "lucide-react";

export const metadata: Metadata = pageMeta({ title: "Security and payments", description: "How PastaPOS keeps your money, your customers' details and your staff accounts safe.", path: "/security" });

const POINTS = [
  [ShieldCheck, "Money is only counted when it is paid", "An order reaches the kitchen only after the payment is confirmed. Card and mobile money details never touch our system; the payment provider handles them."],
  [KeyRound, "An extra login code", "Anyone can turn on an extra login code (an authenticator app) for their account, and it is required for platform administrators. Staff accounts can be turned off at any time, and their sign-ins end straight away."],
  [Receipt, "Every change is written down", "Refunds, discounts, price changes and stock counts are recorded with who did them and when."],
  [Users, "Each person sees only their part", "Cashiers, cooks, pickup staff and accountants each see what their job needs. Branch staff only see their own branch."],
];

export default function Security() {
  return (
    <main className="overflow-x-clip">
      <Nav />
      <PageHero tag="Security" title={<>Your money and your customers&apos; details, <span className="text-forest">kept safe.</span></>} sub="Plain answers about how PastaPOS protects your restaurant." />
      <section className="bg-white px-5 pb-20">
        <div className="mx-auto grid max-w-4xl gap-x-12 gap-y-10 sm:grid-cols-2">
          {POINTS.map(([Icon, t, d]) => (
            <div key={t as string}>
              <span className="flex size-10 items-center justify-center rounded-lg bg-mint text-forest"><Icon size={20} /></span>
              <h2 className="mt-4 text-lg font-semibold tracking-tight">{t as string}</h2>
              <p className="mt-2 leading-7 text-ink/65">{d as string}</p>
            </div>
          ))}
        </div>
      </section>
      <Footer />
    </main>
  );
}
