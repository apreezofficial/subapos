import Link from "next/link";
import { ArrowRight, Bot, ChefHat, CloudOff, Gift, HandPlatter, Package, QrCode, ReceiptText, Store, BarChart3 } from "lucide-react";

const cards = [
  [HandPlatter, "Waiter app", "Take orders at the table. Fast, error-free."],
  [ChefHat, "Kitchen & ready screen", "Orders hit the kitchen the second they're sent."],
  [QrCode, "QR & tablet ordering", "Guests scan, browse and order from their phone."],
  [Store, "Online orders", "Your own storefront with checkout and tracking."],
  [Gift, "Loyalty", "Points and discount codes that bring people back."],
  [Package, "Inventory", "Stock, barcodes and products, live."],
  [ReceiptText, "Receipts & invoices", "Branded, with the full tax breakdown."],
  [BarChart3, "Reports & audit logs", "Real-time sales and a record of every action."],
  [CloudOff, "Works offline", "No internet? Sales continue and sync later."],
  [Bot, "WhatsApp AI agent", "Takes orders and answers questions, 24/7."],
] as const;

/** Plain icon grid: no photos, no gradients. */
export default function FeatureCards() {
  return (
    <>
      <div className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map(([Icon, title, desc]) => (
          <article key={title}>
            <span className="flex size-10 items-center justify-center rounded-lg bg-mint text-forest"><Icon size={20} /></span>
            <h3 className="mt-4 text-base font-semibold">{title}</h3>
            <p className="mt-1.5 text-sm leading-6 text-ink/65">{desc}</p>
          </article>
        ))}
      </div>
      <p className="mt-12"><Link href="/features" className="group inline-flex items-center gap-2 text-sm font-medium underline decoration-ink/30 underline-offset-4 hover:decoration-ink">See every feature <ArrowRight size={15} className="transition-transform group-hover:translate-x-1" /></Link></p>
    </>
  );
}
