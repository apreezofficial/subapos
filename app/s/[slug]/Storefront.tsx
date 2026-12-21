"use client";
/* eslint-disable @next/next/no-img-element */
import DishImage from "@/components/DishImage";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Plus, Search, ShoppingBag, Clock, Gift } from "lucide-react";
import type { MenuItem, StoreSettings } from "@/lib/db";
import { ghs, useCart } from "@/lib/cart";
import SpinWheel from "./SpinWheel";
import ProductModal from "@/components/ProductModal";
import SoundToggle from "@/components/SoundToggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";

const fonts = { sans: "font-sans", serif: "font-serif", mono: "font-mono" } as const;

export default function Storefront({ store, menu, preview = false, tableInfo = null }: { store: StoreSettings; menu: MenuItem[]; preview?: boolean; tableInfo?: { table: string; token: string } | null }) {
  const { cart, addMany, count } = useCart(store.slug);
  const [cat, setCat] = useState("All");
  const [q, setQ] = useState("");
  const [spin, setSpin] = useState(false);
  const [open, setOpen] = useState<MenuItem | null>(null);
  // Remember a verified table QR for checkout.
  useEffect(() => {
    if (tableInfo && !preview) sessionStorage.setItem(`pasta:table:${store.slug}`, JSON.stringify(tableInfo));
  }, [tableInfo, preview, store.slug]);

  const dishes = menu.filter((m) => m.category !== "Extras");
  const extras = menu.filter((m) => m.category === "Extras");
  const cats = ["All", ...Array.from(new Set(dishes.map((m) => m.category)))];
  const items = useMemo(
    () => dishes.filter((m) => (cat === "All" || m.category === cat) && m.name.toLowerCase().includes(q.toLowerCase())),
    [dishes, cat, q],
  );
  const total = menu.reduce((s, m) => s + (cart[m.id] ?? 0) * m.price, 0);
  const brand = store.primaryColor;

  return (
    <div className="min-h-screen bg-cream">
      <header className="relative">
        <div className="h-52 bg-cover bg-center sm:h-64" style={{ backgroundImage: `url(${store.headerImage})` }} />
        <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/10 to-transparent" />
      </header>

      <div className="relative mx-auto -mt-16 max-w-5xl px-4">
        <Card className="flex-row flex-wrap items-center gap-4 p-4 sm:p-5">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-ink/15 text-3xl font-semibold text-white" style={{ background: brand }}>
            {store.logo ? <img src={store.logo} alt="" className="h-full w-full object-cover" /> : store.name[0]}
          </div>
          <div className="min-w-[9rem] flex-1">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest" style={{ color: brand }}>
              <span className={`inline-block h-2 w-2 rounded-full ${store.acceptingOrders === false ? "bg-ink/40" : "pulse-ring bg-leaf"}`} /> {store.acceptingOrders === false ? "Not taking orders" : "Open for orders"}{tableInfo ? ` · Table ${tableInfo.table}` : ""}
            </p>
            <h1 className={`text-2xl font-semibold leading-tight tracking-tight sm:text-3xl ${fonts[store.headingFont]}`}>{store.name}</h1>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-ink/75">
              {store.prepMinutes ? <span className="flex items-center gap-1"><Clock size={13} /> About {store.prepMinutes} min</span> : null}
            </p>
          </div>
          {!preview && (
            <div className="ml-auto flex shrink-0 items-center gap-2">
              <SoundToggle className="!h-[38px] !w-[38px] shrink-0" />
              {store.spinEnabled && <Button size="sm" onClick={() => setSpin(true)} className="bg-sun text-ink hover:bg-sun/90"><Gift size={15} /> Play &amp; win</Button>}
            </div>
          )}
        </Card>
        {!preview && (store.about || store.address || store.phone) && (
          <nav aria-label="More about us" className="mt-3 flex flex-wrap gap-2 text-sm font-bold">
            {store.about && <Link href={`/s/${store.slug}/about`} className="rounded-full border border-ink/15 bg-white px-4 py-1.5 hover:border-ink/40">About us</Link>}
            {(store.address || store.phone) && <Link href={`/s/${store.slug}/visit`} className="rounded-full border border-ink/15 bg-white px-4 py-1.5 hover:border-ink/40">Visit us</Link>}
          </nav>
        )}
      </div>

      {store.acceptingOrders === false && !preview && (
        <p role="status" className="mx-auto mt-4 max-w-5xl rounded-2xl border border-ink/15 bg-blush px-4 py-3 text-center text-sm font-bold">{store.orderingMessage || "We are not taking orders right now."} You can still look at the menu.</p>
      )}
      {store.reservationsEnabled && !preview && (
        <p className="mx-auto mt-4 max-w-5xl px-4 text-center text-sm font-bold"><Link href={`/s/${store.slug}/reserve`} className="underline" style={{ color: brand }}>Book a table</Link></p>
      )}
      <main className="mx-auto max-w-5xl px-4 pb-32 pt-8">
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <h2 className={`mr-auto text-2xl font-semibold tracking-tight ${fonts[store.headingFont]}`}>Our Menu</h2>
          <div className="relative w-full sm:w-64">
            <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink/70" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search menu" className="!rounded-full !py-2.5 !pl-10" />
          </div>
        </div>
        <div className="no-scrollbar mb-6 flex gap-2 overflow-x-auto pb-1">
          {cats.map((c) => (
            <button
              key={c}
              onClick={() => setCat(c)}
              className="shrink-0 rounded-full border border-ink/15 px-4 py-1.5 text-sm font-bold transition "
              style={cat === c ? { background: brand, color: "#fff" } : { background: "#fff" }}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-4 sm:gap-5 md:grid-cols-3">
          {items.map((m, i) => (
            <button
              key={m.id}
              onClick={() => !m.soldOut && setOpen(m)}
              disabled={!!m.soldOut}
              aria-label={m.soldOut ? `${m.name}, sold out` : undefined}
              className={`nb nb-lift group overflow-hidden bg-white text-left !rounded-3xl ${m.soldOut ? "opacity-60 grayscale" : ""}`}
              style={{ animation: `rise .55s ${Math.min(i, 8) * 0.05}s both` }}
            >
              <div className="relative overflow-hidden">
                <DishImage src={m.image} name={m.name} className="h-36 w-full object-cover transition duration-500 group-hover:scale-110 sm:h-44" />
                {m.soldOut ? (
                  <span className="absolute bottom-2 right-2 rounded-full border border-ink/15 bg-white px-3 py-1 text-xs font-semibold">Sold out</span>
                ) : (
                  <span className="absolute bottom-2 right-2 flex h-9 w-9 items-center justify-center rounded-full border border-ink/15 bg-white transition group-hover:rotate-90" style={{ color: brand }}>
                    <Plus size={18} strokeWidth={3} />
                  </span>
                )}
              </div>
              <div className="p-3.5">
                <p className="truncate font-semibold">{m.name}</p>
                <p className="mt-0.5 line-clamp-1 text-xs font-medium text-ink/70">{m.description}</p>
                <p className="mt-2 font-semibold" style={{ color: brand }}>{ghs(m.price)}</p>
              </div>
            </button>
          ))}
        </div>
        {!items.length && <p className="py-16 text-center font-semibold text-ink/70">No dishes match your search.</p>}
      </main>

      {!preview && count > 0 && store.acceptingOrders !== false && (
        <Link
          href={`/s/${store.slug}/checkout`}
          className="pop fixed bottom-5 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-between rounded-full px-5 py-4 text-base font-semibold text-white shadow-[0_8px_24px_-8px_rgba(11,19,15,0.35)]"
          style={{ background: brand }}
        >
          <span className="flex items-center gap-2"><ShoppingBag size={18} /> View cart · {count}</span>
          <span>{ghs(total)}</span>
        </Link>
      )}
      {open && <ProductModal item={open} extras={extras} brand={brand} onClose={() => setOpen(null)} onAdd={(ids) => !preview && addMany(ids)} />}
      {spin && store.spinEnabled && <SpinWheel onClose={() => setSpin(false)} slug={store.slug} title={store.gameTitle || "Spin-to-win"} text={store.gameText} sound={store.gameSound !== false} />}
    </div>
  );
}
