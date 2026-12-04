"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Bot, ChefHat, CloudOff, Gift, HandPlatter, Package, QrCode, ReceiptText, Store, BarChart3 } from "lucide-react";

// Photos live in /public/features/<slug>.jpg (prompts in docs/IMAGE_PROMPTS.md). Until a photo exists the card shows its gradient + icon.
const cards = [
  ["waiter-app", HandPlatter, "Waiter app", "Take orders at the table. Fast, error-free.", "from-tangerine to-sun"],
  ["kitchen", ChefHat, "Kitchen & ready screen", "Orders hit the kitchen the second they're sent.", "from-leaf to-forest"],
  ["qr-ordering", QrCode, "QR & tablet ordering", "Guests scan, browse and order from their phone.", "from-grape to-sky"],
  ["online-orders", Store, "Online orders", "Your own storefront with checkout and tracking.", "from-sun to-tangerine"],
  ["loyalty", Gift, "Loyalty & games", "Points, codes and Spin-It rewards.", "from-[#e11d8f] to-blush"],
  ["inventory", Package, "Inventory", "Stock, barcodes and products, live.", "from-forest to-leaf"],
  ["receipts", ReceiptText, "Receipts & invoices", "Branded, with the full tax breakdown.", "from-sky to-grape"],
  ["reports", BarChart3, "Reports & audit logs", "Real-time sales and a record of every action.", "from-tangerine to-[#e11d8f]"],
  ["offline", CloudOff, "Works offline", "No internet? No wahala. It syncs later.", "from-night-2 to-forest"],
  ["whatsapp-ai", Bot, "WhatsApp AI agent", "Takes orders and answers questions, 24/7.", "from-leaf to-sun"],
] as const;

function Card({ slug, Icon, title, desc, grad }: { slug: string; Icon: typeof Bot; title: string; desc: string; grad: string }) {
  const [ok, setOk] = useState(true);
  return (
    <article className={`group relative aspect-[3/4] w-[72vw] max-w-[300px] shrink-0 snap-center overflow-hidden rounded-[1.6rem] border-2 border-ink bg-gradient-to-br ${grad} shadow-[4px_4px_0_#ffc501] transition duration-300 hover:-translate-y-1.5 hover:shadow-[7px_7px_0_#ffc501] sm:w-auto sm:max-w-none`}>
      <Icon className="absolute left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2 text-white/40" size={72} strokeWidth={1.4} />
      {ok && <img src={`/features/${slug}.jpg`} alt={title} loading="lazy" onError={() => setOk(false)} className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-110" />}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/90 via-ink/50 to-transparent p-4 pt-16">
        <h3 className="inline-block rounded-full bg-white px-3.5 py-1.5 text-sm font-extrabold text-ink">{title}</h3>
        <p className="mt-2 text-sm font-medium leading-snug text-white/85 sm:max-h-0 sm:overflow-hidden sm:opacity-0 sm:transition-all sm:duration-300 sm:group-hover:max-h-20 sm:group-hover:opacity-100">{desc}</p>
      </div>
    </article>
  );
}

export default function FeatureCards() {
  return (
    <>
    <div className="no-scrollbar mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-4 px-4 pb-6 sm:mx-auto sm:grid sm:max-w-6xl sm:snap-none sm:grid-cols-3 sm:overflow-visible sm:px-5 lg:grid-cols-5">
      {cards.map(([slug, Icon, title, desc, grad]) => (
        <Card key={slug} slug={slug} Icon={Icon} title={title} desc={desc} grad={grad} />
      ))}
    </div>
    <p className="mt-2 text-center"><Link href="/features" className="btn btn-sun">See every feature <ArrowRight size={16} /></Link></p>
    </>
  );
}
