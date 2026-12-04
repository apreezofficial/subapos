import Link from "next/link";

const features = [
  ["Kitchen app", "Send orders to the kitchen in real time.", "/dashboard/kitchen"],
  ["Online storefront", "A branded website for your restaurant, built in minutes.", "/dashboard/builder"],
  ["Digital menu (QR)", "Customers scan, browse and order from the table.", "/s/a-plus-restaurant/qr"],
  ["Online checkout", "Pickup or delivery, points, discount codes and live tracking.", "/s/a-plus-restaurant"],
  ["Spin-It games", "Reward customers with discounts and free items.", "/s/a-plus-restaurant"],
  ["AI sales agent", "Takes orders on WhatsApp, 24/7. Coming soon.", "#"],
];

export default function Home() {
  return (
    <main className="min-h-screen bg-white text-neutral-900">
      <nav className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
        <span className="text-xl font-extrabold text-emerald-700">SubaPOS</span>
        <Link href="/dashboard/builder" className="rounded-full bg-orange-500 px-5 py-2 text-sm font-bold text-white">Get started</Link>
      </nav>
      <section className="mx-auto max-w-5xl px-6 pb-16 pt-10">
        <h1 className="text-5xl font-extrabold leading-tight">
          The All-in-One <span className="text-emerald-700">Restaurant POS</span>
        </h1>
        <p className="mt-4 max-w-xl text-lg text-neutral-600">
          Run your restaurant smarter, from orders and kitchen to online sales and customer engagement.
        </p>
        <div className="mt-6 flex gap-4">
          <div className="rounded-2xl bg-emerald-50 px-6 py-4"><b className="text-2xl">GH₵300</b><p className="text-sm">per month</p></div>
          <div className="rounded-2xl bg-emerald-700 px-6 py-4 text-white"><b className="text-2xl">GH₵3,000</b><p className="text-sm">per year · save 17%</p></div>
        </div>
      </section>
      <section className="mx-auto grid max-w-5xl gap-4 px-6 pb-20 sm:grid-cols-2 lg:grid-cols-3">
        {features.map(([t, d, href]) => (
          <Link key={t} href={href} className="rounded-2xl bg-emerald-50/60 p-5 ring-1 ring-emerald-100 hover:ring-emerald-400">
            <h3 className="font-bold">{t}</h3>
            <p className="mt-1 text-sm text-neutral-600">{d}</p>
          </Link>
        ))}
      </section>
      <footer className="border-t py-6 text-center text-sm text-neutral-500">subapos.com · 0545514179 · info@clevertech.studio</footer>
    </main>
  );
}
