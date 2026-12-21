import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Nav from "@/components/Nav";
import { Footer, PageHero } from "@/components/marketing";
import { Card } from "@/components/ui/card";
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
      <section className="bg-cream px-4 pb-16 sm:px-5">
        <div className="mx-auto grid max-w-4xl gap-4 sm:grid-cols-2">
          {POINTS.map(([Icon, t, d]) => (
            <Card key={t as string} className="gap-3 p-6">
              <Icon size={26} className="text-forest" />
              <h2 className="text-lg font-extrabold">{t as string}</h2>
              <p className="font-medium text-ink/75">{d as string}</p>
            </Card>
          ))}
        </div>
      </section>
      <Footer />
    </main>
  );
}
