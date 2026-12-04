"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useMemo, useState } from "react";
import type { MenuItem, StoreSettings } from "@/lib/db";
import { ghs, useCart } from "@/lib/cart";
import SpinWheel from "./SpinWheel";

const fonts = { sans: "font-sans", serif: "font-serif", mono: "font-mono" } as const;

export default function Storefront({ store, menu, preview = false }: { store: StoreSettings; menu: MenuItem[]; preview?: boolean }) {
  const { cart, add, remove, count } = useCart(store.slug);
  const [cat, setCat] = useState("All");
  const [q, setQ] = useState("");
  const [spin, setSpin] = useState(false);
  const cats = ["All", ...Array.from(new Set(menu.map((m) => m.category)))];
  const items = useMemo(
    () => menu.filter((m) => (cat === "All" || m.category === cat) && m.name.toLowerCase().includes(q.toLowerCase())),
    [menu, cat, q],
  );
  const total = menu.reduce((s, m) => s + (cart[m.id] ?? 0) * m.price, 0);

  return (
    <div className="min-h-screen bg-[#f6faf7]" style={{ ["--brand" as string]: store.primaryColor }}>
      <header className="relative">
        <div className="h-44 bg-cover bg-center" style={{ backgroundImage: `url(${store.headerImage})` }} />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
        <div className="absolute bottom-4 left-4 right-4 mx-auto flex max-w-5xl items-center gap-3 text-white">
          <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl bg-white text-2xl font-black" style={{ color: store.primaryColor }}>
            {store.logo ? <img src={store.logo} alt="" className="h-full w-full object-cover" /> : store.name[0]}
          </div>
          <div>
            <p className="text-xs uppercase tracking-widest text-white/80">Official storefront</p>
            <h1 className={`text-2xl font-bold ${fonts[store.headingFont]}`}>{store.name}</h1>
          </div>
          {!preview && (
            <button onClick={() => setSpin(true)} className="ml-auto rounded-full bg-amber-400 px-4 py-2 text-sm font-bold text-black">
              🎡 Play &amp; win
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-28 pt-6">
        <h2 className={`mb-3 text-xl font-bold ${fonts[store.headingFont]}`}>Our Menu</h2>
        <div className="mb-5 flex flex-wrap items-center gap-2">
          {cats.map((c) => (
            <button
              key={c}
              onClick={() => setCat(c)}
              className="rounded-full border px-3 py-1 text-sm"
              style={cat === c ? { background: store.primaryColor, borderColor: store.primaryColor, color: "#fff" } : {}}
            >
              {c}
            </button>
          ))}
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search menu" className="ml-auto rounded-full border bg-white px-4 py-1.5 text-sm" />
        </div>

        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {items.map((m) => (
            <div key={m.id} className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={m.image} alt={m.name} className="h-32 w-full object-cover" />
              <div className="p-3">
                <p className="text-sm font-semibold leading-tight">{m.name}</p>
                <p className="mt-0.5 line-clamp-1 text-xs text-neutral-500">{m.description}</p>
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-sm font-bold" style={{ color: store.primaryColor }}>{ghs(m.price)}</span>
                  {cart[m.id] ? (
                    <div className="flex items-center gap-2 text-sm">
                      <button onClick={() => remove(m.id)} className="h-6 w-6 rounded-full border">−</button>
                      {cart[m.id]}
                      <button onClick={() => add(m.id)} className="h-6 w-6 rounded-full text-white" style={{ background: store.primaryColor }}>+</button>
                    </div>
                  ) : (
                    <button onClick={() => add(m.id)} className="rounded-full px-3 py-1 text-xs font-bold text-white" style={{ background: store.primaryColor }}>
                      + Add
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </main>

      {!preview && count > 0 && (
        <Link
          href={`/s/${store.slug}/checkout`}
          className="fixed bottom-4 left-1/2 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center justify-between rounded-full px-6 py-4 font-bold text-white shadow-xl"
          style={{ background: store.primaryColor }}
        >
          <span>View cart · {count} item{count > 1 ? "s" : ""}</span>
          <span>{ghs(total)}</span>
        </Link>
      )}
      {spin && <SpinWheel onClose={() => setSpin(false)} slug={store.slug} />}
    </div>
  );
}
