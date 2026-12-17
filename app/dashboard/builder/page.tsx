"use client";
import { useEffect, useState } from "react";
import { ExternalLink, Upload } from "lucide-react";
import type { MenuItem, StoreSettings } from "@/lib/db";
import Storefront from "@/app/s/[slug]/Storefront";
import { useSession } from "@/components/SessionProvider";

const COLORS = ["#0c513f", "#ff884d", "#8c77ec", "#e11d8f", "#0ea5e9", "#0b130f"];
const HEADERS = [
  "https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=1200&q=70",
  "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1200&q=70",
  "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1200&q=70",
];

export default function Builder() {
  const SLUG = useSession().business.slug;
  const [store, setStore] = useState<StoreSettings | null>(null);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch(`/api/store/${SLUG}`).then((r) => r.json()).then((d) => { setStore(d.store); setMenu(d.menu); });
  }, [SLUG]);
  if (!store) return <p className="p-10 font-bold text-ink/60">Loading…</p>;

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
  const label = "mb-2 mt-6 block text-[10px] font-extrabold uppercase tracking-widest text-ink/45";
  const input = "w-full rounded-2xl border border-ink/15 bg-white px-3 py-2.5 text-sm font-medium outline-none transition focus:border-ink";

  return (
    <div className="flex h-full flex-col lg:flex-row">
      <aside className="w-full shrink-0 overflow-y-auto border-b-2 border-ink bg-white p-6 lg:w-80 lg:border-b-0 lg:border-r-2">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-extrabold">Storefront</h1>
          <a href={`/s/${SLUG}`} target="_blank" className="flex items-center gap-1 text-xs font-bold text-ink/55 hover:text-ink">View <ExternalLink size={12} /></a>
        </div>
        <label className={label}>Store name</label>
        <input className={input} value={store.name} onChange={(e) => set("name", e.target.value)} />
        <label className={label}>Logo</label>
        <label className="flex cursor-pointer items-center gap-2 rounded-2xl border border-dashed border-ink/30 p-3 text-sm font-bold text-ink/70 transition hover:border-ink hover:text-ink">
          <Upload size={16} /> Upload logo
          <input type="file" accept="image/*" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
        </label>
        <label className={label}>Header</label>
        <div className="grid grid-cols-3 gap-2">
          {HEADERS.map((h) => (
            <button key={h} onClick={() => set("headerImage", h)} className={`h-14 rounded-xl bg-cover bg-center transition hover:scale-105 ${store.headerImage === h ? "ring-2 ring-sun ring-offset-2 ring-offset-white" : ""}`} style={{ backgroundImage: `url(${h})` }} />
          ))}
        </div>
        <label className={label}>Primary colour</label>
        <div className="flex gap-2.5">
          {COLORS.map((c) => (
            <button key={c} onClick={() => set("primaryColor", c)} className={`h-9 w-9 rounded-xl border border-ink/30 transition hover:scale-110 ${store.primaryColor === c ? "ring-2 ring-sun ring-offset-2 ring-offset-white" : ""}`} style={{ background: c }} />
          ))}
        </div>
        <label className={label}>Heading font</label>
        <select className={input} value={store.headingFont} onChange={(e) => set("headingFont", e.target.value as StoreSettings["headingFont"])}>
          <option value="sans">Modern</option>
          <option value="serif">Classic</option>
          <option value="mono">Mono</option>
        </select>
        <label className={label}>Type</label>
        <select className={input} value={store.type} onChange={(e) => set("type", e.target.value as StoreSettings["type"])}>
          <option value="restaurant">Restaurant</option>
          <option value="cafe">Cafe</option>
          <option value="retail">Retail</option>
        </select>
        <button onClick={publish} className={`btn mt-8 w-full ${saved ? "btn-white" : "btn-sun"}`}>{saved ? "Published" : "Publish changes"}</button>
      </aside>
      <div className="min-w-0 flex-1 overflow-y-auto bg-cream text-ink">
        <Storefront store={store} menu={menu} preview />
      </div>
    </div>
  );
}
