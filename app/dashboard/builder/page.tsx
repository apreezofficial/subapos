"use client";
import { useEffect, useState } from "react";
import { ExternalLink, Upload } from "lucide-react";
import type { MenuItem, StoreSettings } from "@/lib/db";
import Storefront from "@/app/s/[slug]/Storefront";
import { useSession } from "@/components/SessionProvider";
import { Button } from "@/components/ui/button";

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
  const [draft, setDraft] = useState(false);
  const [msg, setMsg] = useState("");
  const [hist, setHist] = useState<{ id: number; label: string | null; created_at: string; snapshot: { primary_color?: string; heading_font?: string } }[]>([]);
  const [identity, setIdentity] = useState<{ name: string; type: string } | null>(null);

  useEffect(() => {
    // The live page, plus any unpublished draft laid over it. Changes stay a draft until Publish.
    Promise.all([fetch(`/api/store/${SLUG}`).then((r) => r.json()), fetch("/api/x/theme").then((r) => r.json()).catch(() => ({}))]).then(([d, t]) => {
      const dr = t?.draft;
      setStore(dr ? { ...d.store, logo: dr.logo_url ?? "", headerImage: dr.header_image_url ?? "", primaryColor: dr.primary_color ?? d.store.primaryColor, headingFont: dr.heading_font ?? d.store.headingFont } : d.store);
      setDraft(!!dr); setHist(t?.revisions ?? []); setMenu(d.menu); setIdentity({ name: d.store.name, type: d.store.type });
    });
  }, [SLUG]);
  if (!store) return <p className="p-10 font-bold text-ink/75">Loading…</p>;

  const set = <K extends keyof StoreSettings>(k: K, v: StoreSettings[K]) => { setStore({ ...store, [k]: v }); setSaved(false); setMsg(""); };
  const upload = (f?: File) => {
    if (!f) return;
    const r = new FileReader();
    r.onload = () => set("logo", String(r.result));
    r.readAsDataURL(f);
  };
  const theme = () => ({ logo_url: store.logo || null, header_image_url: store.headerImage || null, primary_color: store.primaryColor, heading_font: store.headingFont });
  const put = (url: string, method: string, body?: unknown) => fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const refreshHist = async () => { const t = await (await fetch("/api/x/theme")).json().catch(() => ({})); setHist(t.revisions ?? []); };
  const saveDraft = async () => {
    const r = await put("/api/x/theme/draft", "PUT", theme());
    if (!r.ok) return setMsg((await r.json().catch(() => ({}))).error ?? "Could not save the draft.");
    setDraft(true); setSaved(false); setMsg("Draft saved. Your live page has not changed yet.");
  };
  const publish = async () => {
    let r = await put("/api/x/theme/draft", "PUT", theme());
    if (r.ok && identity && (identity.name !== store.name || identity.type !== store.type)) r = await put(`/api/store/${SLUG}`, "PUT", { name: store.name, type: store.type });
    if (r.ok) r = await put("/api/x/theme/publish", "POST", {});
    if (!r.ok) return setMsg((await r.json().catch(() => ({}))).error ?? "Could not publish.");
    setIdentity({ name: store.name, type: store.type }); setDraft(false); setSaved(true); setMsg("Published. Customers see it now."); refreshHist();
  };
  const discard = async () => { await put("/api/x/theme/draft", "DELETE"); window.location.reload(); };
  const restore = async (id: number) => {
    const r = await put(`/api/x/theme/restore/${id}`, "POST", {});
    if (!r.ok) return setMsg((await r.json().catch(() => ({}))).error ?? "Could not restore.");
    window.location.reload();
  };
  const label = "mb-2 mt-6 block text-[10px] font-semibold uppercase tracking-widest text-ink/70";
  const input = "w-full rounded-2xl border border-ink/15 bg-white px-3 py-2.5 text-sm font-medium outline-none transition focus:border-ink";

  return (
    <div className="flex h-full flex-col lg:flex-row">
      <aside className="w-full shrink-0 overflow-y-auto border-b border-ink/20 bg-white p-6 lg:w-80 lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-xl font-semibold tracking-[-0.02em]">Online shop</h1>
          <a href={`/s/${SLUG}`} target="_blank" className="flex shrink-0 items-center gap-1 text-xs font-semibold text-ink/70 hover:text-ink">View <ExternalLink size={12} /></a>
        </div>
        <p className="mt-1 text-sm text-ink/65">How your online page looks: logo, colours and header picture. Publish when you are happy.</p>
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
        {draft && <p className="mt-6 rounded-xl bg-butter px-3 py-2 text-xs font-bold">You have an unpublished draft. The live page still shows the last published version.</p>}
        <div className="mt-6 grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={saveDraft}>Save draft</Button>
          <button onClick={publish} className={`btn ${saved ? "btn-white" : "btn-sun"}`}>{saved ? "Published" : "Publish"}</button>
        </div>
        {draft && <button onClick={discard} className="mt-2 w-full text-center text-xs font-bold text-ink/70 underline">Discard the draft</button>}
        {msg && <p role="status" className="mt-3 text-xs font-bold text-ink/70">{msg}</p>}
        {hist.length > 0 && (
          <>
            <label className={label}>Earlier versions</label>
            <ul className="space-y-1.5">
              {hist.slice(0, 6).map((h) => (
                <li key={h.id} className="flex items-center gap-2 text-xs font-semibold">
                  <span className="h-4 w-4 shrink-0 rounded-full border border-ink/30" style={{ background: h.snapshot.primary_color }} />
                  <span className="min-w-0 flex-1 truncate">{h.label ?? "Published"} · {new Date(h.created_at).toLocaleDateString()}</span>
                  <button onClick={() => restore(h.id)} className="font-semibold underline">Restore</button>
                </li>
              ))}
            </ul>
          </>
        )}
      </aside>
      <div className="min-w-0 flex-1 overflow-y-auto bg-cream text-ink">
        <Storefront store={store} menu={menu} preview />
      </div>
    </div>
  );
}
