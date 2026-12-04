"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { MenuItem, StoreSettings } from "@/lib/db";
import Storefront from "@/app/s/[slug]/Storefront";

const SLUG = "a-plus-restaurant"; // TODO: from the signed-in business once auth exists
const COLORS = ["#1fb57a", "#f26a1b", "#e11d8f", "#0ea5e9"];
const HEADERS = [
  "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=1200&q=70",
  "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1200&q=70",
  "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1200&q=70",
];

export default function Builder() {
  const [store, setStore] = useState<StoreSettings | null>(null);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch(`/api/store/${SLUG}`).then((r) => r.json()).then((d) => { setStore(d.store); setMenu(d.menu); });
  }, []);
  if (!store) return <p className="p-10">Loading…</p>;

  const set = <K extends keyof StoreSettings>(k: K, v: StoreSettings[K]) => { setStore({ ...store, [k]: v }); setSaved(false); };
  const upload = (f?: File) => {
    if (!f) return;
    const r = new FileReader();
    r.onload = () => set("logo", String(r.result));
    r.readAsDataURL(f);
  };
  const publish = async () => {
    await fetch(`/api/store/${SLUG}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(store) });
    setSaved(true);
  };
  const label = "mb-1 mt-5 block text-[10px] font-bold uppercase tracking-widest text-neutral-500";

  return (
    <div className="flex h-screen flex-col">
      <div className="flex items-center justify-between border-b px-4 py-2 text-sm">
        <b>Website builder</b>
        <div className="flex items-center gap-4">
          <Link href={`/s/${SLUG}`} target="_blank" className="text-neutral-500">View store</Link>
          <Link href={`/s/${SLUG}/qr`} target="_blank" className="text-neutral-500">QR menu</Link>
          <button onClick={publish} className="rounded-full bg-orange-500 px-4 py-1.5 font-bold text-white">{saved ? "Published ✓" : "Publish"}</button>
        </div>
      </div>
      <div className="flex min-h-0 flex-1">
        <aside className="w-64 shrink-0 overflow-y-auto border-r p-4">
          <label className={label}>Store name</label>
          <input className="w-full rounded-lg border px-2 py-1.5 text-sm" value={store.name} onChange={(e) => set("name", e.target.value)} />
          <label className={label}>Logo</label>
          <input type="file" accept="image/*" onChange={(e) => upload(e.target.files?.[0])} className="text-xs" />
          <label className={label}>Header</label>
          <div className="grid grid-cols-3 gap-2">
            {HEADERS.map((h) => (
              <button key={h} onClick={() => set("headerImage", h)} className={`h-12 rounded bg-cover ${store.headerImage === h ? "ring-2 ring-orange-500" : ""}`} style={{ backgroundImage: `url(${h})` }} />
            ))}
          </div>
          <label className={label}>Primary color</label>
          <div className="flex gap-2">
            {COLORS.map((c) => (
              <button key={c} onClick={() => set("primaryColor", c)} className={`h-7 w-7 rounded-md ${store.primaryColor === c ? "ring-2 ring-black ring-offset-2" : ""}`} style={{ background: c }} />
            ))}
          </div>
          <label className={label}>Heading font</label>
          <select className="w-full rounded-lg border px-2 py-1.5 text-sm" value={store.headingFont} onChange={(e) => set("headingFont", e.target.value as StoreSettings["headingFont"])}>
            <option value="sans">Modern</option>
            <option value="serif">Classic</option>
            <option value="mono">Mono</option>
          </select>
          <label className={label}>Type</label>
          <select className="w-full rounded-lg border px-2 py-1.5 text-sm" value={store.type} onChange={(e) => set("type", e.target.value as StoreSettings["type"])}>
            <option value="restaurant">Restaurant</option>
            <option value="cafe">Cafe</option>
            <option value="retail">Retail</option>
          </select>
        </aside>
        <div className="min-w-0 flex-1 overflow-y-auto bg-neutral-100">
          <Storefront store={store} menu={menu} preview />
        </div>
      </div>
    </div>
  );
}
