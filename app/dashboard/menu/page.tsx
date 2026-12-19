"use client";
/* eslint-disable @next/next/no-img-element -- dish photos are small data URLs, next/image cannot optimise them */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, ImagePlus, Pencil, Plus, ScanBarcode, Search, Trash2, X } from "lucide-react";
import BarcodeScanner from "@/components/BarcodeScanner";
import { play } from "@/lib/sounds";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";

type Product = { id: string; name: string; price: number; description: string; image: string; categoryId: string; category: string; isExtra: boolean; isAvailable: boolean; stock: number | null; barcode: string; station: string };
type Category = { id: string; name: string };
type Form = { id?: string; name: string; price: string; description: string; image: string; categoryId: string; isExtra: boolean; isAvailable: boolean; stock: string; barcode: string; station: string };

const STATIONS = [["grill", "Grill"], ["wok", "Wok"], ["pots", "Pots & sides"]] as const;
const draftKey = (id?: string) => `pasta.menu.draft.${id ?? "new"}`;
const blank: Form = { name: "", price: "", description: "", image: "", categoryId: "", isExtra: false, isAvailable: true, stock: "", barcode: "", station: "pots" };

/** Shrinks a chosen photo to a small JPEG so it stays light on phones and fits the 300 KB limit. */
function shrink(file: File, max = 640): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      let q = 0.8, out = c.toDataURL("image/jpeg", q);
      while (out.length > 250000 && q > 0.3) { q -= 0.1; out = c.toDataURL("image/jpeg", q); }
      if (out.length > 290000) reject(new Error("That photo is too large. Try a smaller one."));
      else resolve(out);
    };
    img.onerror = () => reject(new Error("That file is not a readable image."));
    img.src = url;
  });
}

export default function Menu() {
  const [products, setProducts] = useState<Product[]>([]);
  const [cats, setCats] = useState<Category[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const [form, setForm] = useState<Form | null>(null);
  const [busy, setBusy] = useState(false);
  const [formErr, setFormErr] = useState("");
  const [newCat, setNewCat] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const base = useRef<Form>(blank);
  const [restored, setRestored] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [note, setNote] = useState("");

  // Drafts: whatever is typed is kept on this device until the dish is saved or the draft is discarded.
  function open(f: Form) {
    base.current = f;
    let draft: { form: Form; newCat: string } | null = null;
    try { draft = JSON.parse(localStorage.getItem(draftKey(f.id)) ?? "null"); } catch { /* ignore a corrupt draft */ }
    setRestored(!!draft); setNewCat(draft?.newCat ?? ""); setFormErr(""); setNote("");
    setForm(draft?.form ?? f);
  }
  useEffect(() => {
    if (!form) return;
    const dirty = JSON.stringify(form) !== JSON.stringify(base.current) || newCat.trim() !== "";
    try {
      if (dirty) localStorage.setItem(draftKey(form.id), JSON.stringify({ form, newCat }));
      else localStorage.removeItem(draftKey(form.id));
    } catch { /* storage full or blocked */ }
  }, [form, newCat]);
  function discard() {
    if (form) try { localStorage.removeItem(draftKey(form.id)); } catch { /* nothing to clear */ }
    setForm(null); setNewCat(""); setRestored(false);
  }
  // Read after mount (not during render) so the server and browser render the same first paint.
  const [newDraft, setNewDraft] = useState(false);
  useEffect(() => {
    try { setNewDraft(!!localStorage.getItem(draftKey())); } catch { setNewDraft(false); } // eslint-disable-line react-hooks/set-state-in-effect
  }, [form]);

  // A scanned barcode fills the field, then packaged items fill their own name and photo when the database knows them.
  async function scanned(code: string) {
    setScanning(false);
    setForm((f) => (f ? { ...f, barcode: code } : f));
    setNote("Barcode added. Looking it up…");
    const d = await fetch(`/api/barcode-lookup?code=${encodeURIComponent(code)}`).then((r) => r.json()).catch(() => ({ found: false }));
    if (d.found) {
      setForm((f) => (f ? { ...f, name: f.name || d.name, description: f.description || d.description, image: f.image || d.image } : f));
      setNote("Barcode added and details filled in from the product database. Check them.");
    } else setNote("Barcode added. No product details found for it, so fill them in.");
  }

  const load = useCallback(async () => {
    const r = await fetch("/api/menu");
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { setErr(d.error ?? "Could not load the menu."); setLoaded(true); return; }
    setErr(""); setProducts(d.products); setCats(d.categories); setLoaded(true);
  }, []);
  useEffect(() => { const t = setTimeout(load, 0); return () => clearTimeout(t); }, [load]);

  const shown = useMemo(() => products.filter((p) => (cat === "all" || p.categoryId === cat || (cat === "extras" && p.isExtra)) && p.name.toLowerCase().includes(q.toLowerCase())), [products, cat, q]);

  async function save() {
    if (!form) return;
    setFormErr("");
    if (!form.name.trim()) return setFormErr("Give the dish a name.");
    const price = Number(form.price);
    if (!form.price || Number.isNaN(price) || price < 0) return setFormErr("Enter a valid price.");
    setBusy(true);
    let categoryId = form.categoryId;
    const wanted = newCat.trim();
    if (wanted) {
      // Reuse a category that already exists (made by an earlier try) instead of creating a duplicate.
      const existing = cats.find((c) => c.name.toLowerCase() === wanted.toLowerCase());
      if (existing) categoryId = existing.id;
      else {
        const cr = await fetch("/api/menu/categories", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: wanted }) });
        const cd = await cr.json().catch(() => ({}));
        if (!cr.ok) { setBusy(false); return setFormErr(`Category "${wanted}": ${cd.error ?? "could not be created."}`); }
        categoryId = cd.category.id;
        setCats((c) => [...c, cd.category]);
      }
      // From here on the dish uses this category, so a failed save can be retried without creating it again.
      setForm((f) => (f ? { ...f, categoryId } : f)); setNewCat("");
    }
    const body = { name: form.name.trim(), price, description: form.description, image: form.image, categoryId, isExtra: form.isExtra, isAvailable: form.isAvailable, stock: form.stock === "" ? null : Number(form.stock), barcode: form.barcode.trim(), station: form.station };
    const r = await fetch(form.id ? `/api/menu/${form.id}` : "/api/menu", { method: form.id ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { play("error"); return setFormErr(`Could not save the dish: ${d.error ?? "unknown error"}`); }
    play("success"); try { localStorage.removeItem(draftKey(form.id)); } catch { /* ignore */ }
    setForm(null); setNewCat(""); setRestored(false); load();
  }

  async function toggle(p: Product) {
    const r = await fetch(`/api/menu/${p.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ isAvailable: !p.isAvailable }) });
    if (r.ok) { play("pop"); load(); } else play("error");
  }
  async function remove(p: Product) {
    if (!confirm(`Delete "${p.name}"? This cannot be undone.`)) return;
    const r = await fetch(`/api/menu/${p.id}`, { method: "DELETE" });
    if (r.ok) { play("pop"); load(); } else { play("error"); setErr((await r.json().catch(() => ({}))).error ?? "Could not delete."); }
  }
  async function pick(f?: File) {
    if (!f || !form) return;
    try { setForm({ ...form, image: await shrink(f) }); setFormErr(""); } catch (e) { setFormErr((e as Error).message); }
  }

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => (f ? { ...f, [k]: v } : f));
  const edit = (p: Product) => { open({ id: p.id, name: p.name, price: String(p.price), description: p.description, image: p.image, categoryId: p.categoryId, isExtra: p.isExtra, isAvailable: p.isAvailable, stock: p.stock === null ? "" : String(p.stock), barcode: p.barcode, station: p.station }); };

  return (
    <div className="p-4 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Menu</h1>
      <p className="mt-1 max-w-xl text-sm font-medium text-ink/75">Your dishes, prices and photos. Only dishes marked available show to customers.</p>
          <p className="mt-1 max-w-xl text-sm font-medium text-ink/75">Add the dishes you sell. They show up on the terminal, your storefront and QR codes straight away.</p>
        </div>
        <button onClick={() => open({ ...blank, categoryId: cats[0]?.id ?? "" })} className="flex items-center gap-2 rounded-2xl border-2 border-ink bg-butter px-4 py-2.5 text-sm font-extrabold shadow-[3px_3px_0_#0b130f] transition hover:-translate-y-0.5"><Plus size={16} /> {newDraft ? "Continue draft" : "Add dish"}</button>
      </div>

      {err && <p className="pop mt-4 flex items-center gap-2 rounded-xl border-2 border-ink bg-blush px-3 py-2 text-sm font-bold"><AlertCircle size={15} /> {err}</p>}

      {loaded && !err && products.length > 0 && (
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <label className="relative min-w-48 flex-1 sm:max-w-xs"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink/70" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search dishes" aria-label="Search dishes" className="!rounded-xl !py-2 !pl-9 text-sm" /></label>
          {[["all", "All"], ...cats.map((c) => [c.id, c.name]), ["extras", "Extras"]].map(([id, label]) => (
            <button key={id} onClick={() => setCat(id)} className={`rounded-full border-2 border-ink px-3 py-1 text-xs font-extrabold ${cat === id ? "bg-ink text-white" : "bg-white"}`}>{label}</button>
          ))}
        </div>
      )}

      {loaded && !err && products.length === 0 && (
        <Card className="mt-8 flex flex-col items-center px-6 py-12 text-center p-4">
          <p className="text-lg font-extrabold">No dishes yet</p>
          <p className="mt-1 max-w-sm text-sm font-medium text-ink/75">Add your first dish with a name, price and photo. Then it is ready to sell on the terminal and your storefront.</p>
          <button onClick={() => open({ ...blank })} className="mt-5 flex items-center gap-2 rounded-2xl border-2 border-ink bg-butter px-4 py-2.5 text-sm font-extrabold shadow-[3px_3px_0_#0b130f]"><Plus size={16} /> Add your first dish</button>
          <button onClick={async () => { const r = await fetch("/api/x/menu/sample", { method: "POST" }); if (r.ok) { play("success"); load(); } else { play("error"); setErr((await r.json().catch(() => ({}))).error ?? "Could not add the sample menu."); } }} className="mt-3 text-sm font-extrabold underline">Or start with 9 sample dishes</button>
        </Card>
      )}

      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {shown.map((p) => (
          <div key={p.id} className={`nb flex gap-3 bg-white p-3 !rounded-2xl ${p.isAvailable ? "" : "opacity-60"}`}>
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border-2 border-ink bg-cream">
              {p.image ? <img src={p.image} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-2xl font-extrabold text-ink/25">{p.name.slice(0, 1)}</div>}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-extrabold">{p.name}</p>
              <p className="text-sm font-bold text-forest">GH₵{p.price.toFixed(2)}</p>
              <div className="mt-1 flex flex-wrap gap-1 text-[10px] font-extrabold uppercase tracking-wide text-ink/70">
                {p.category && <span>{p.category}</span>}{p.isExtra && <span className="rounded bg-butter px-1.5">Extra</span>}{!p.isAvailable && <span className="rounded bg-blush px-1.5">Hidden</span>}{p.stock !== null && <span>{p.stock} left</span>}
              </div>
              <div className="mt-2 flex items-center gap-1.5">
                <button onClick={() => edit(p)} aria-label={`Edit ${p.name}`} className="flex items-center gap-1 rounded-lg border-2 border-ink px-2 py-1 text-xs font-extrabold hover:bg-cream"><Pencil size={12} /> Edit</button>
                <button onClick={() => toggle(p)} className="rounded-lg border-2 border-ink px-2 py-1 text-xs font-extrabold hover:bg-cream">{p.isAvailable ? "Hide" : "Show"}</button>
                <button onClick={() => remove(p)} aria-label={`Delete ${p.name}`} className="ml-auto rounded-lg border-2 border-ink p-1.5 text-ink/75 hover:bg-blush hover:text-ink"><Trash2 size={13} /></button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {form && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-0 sm:items-center sm:p-4">
          <div className="pop max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border-2 border-ink bg-white p-5 sm:rounded-3xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold">{form.id ? "Edit dish" : "Add dish"}</h2>
              <button onClick={() => setForm(null)} aria-label="Close, keeping the draft" className="rounded-full border-2 border-ink p-1.5"><X size={14} /></button>
            </div>
            <p className="mt-1 text-[11px] font-bold text-ink/70">Drafts save automatically on this device.{restored && <> Draft restored. <button onClick={discard} className="underline">Discard draft</button></>}</p>

            <div className="mt-4 flex items-center gap-3">
              <button type="button" onClick={() => file.current?.click()} className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-ink bg-cream" aria-label="Choose a photo">
                {form.image ? <img src={form.image} alt="" className="h-full w-full object-cover" /> : <ImagePlus size={26} className="text-ink/70" />}
              </button>
              <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
              <div className="min-w-0 flex-1 space-y-2">
                <button type="button" onClick={() => file.current?.click()} className="rounded-xl border-2 border-ink px-3 py-1.5 text-xs font-extrabold hover:bg-cream">{form.image ? "Change photo" : "Upload photo"}</button>
                {form.image && <button type="button" onClick={() => set("image", "")} className="ml-2 text-xs font-bold text-ink/70 underline">Remove</button>}
                <Input value={form.image.startsWith("data:") ? "" : form.image} onChange={(e) => set("image", e.target.value)} placeholder="or paste an image link" aria-label="Image link" className="!rounded-xl !py-2 text-sm" />
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="block sm:col-span-2"><span className="text-xs font-extrabold">Name</span><Input value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Jollof rice with chicken" className="mt-1 !rounded-xl !py-2 text-sm" /></label>
              <label className="block"><span className="text-xs font-extrabold">Price (GH₵)</span><Input value={form.price} onChange={(e) => set("price", e.target.value)} inputMode="decimal" placeholder="45.00" className="mt-1 !rounded-xl !py-2 text-sm" /></label>
              <label className="block"><span className="text-xs font-extrabold">Kitchen station</span>
                <select value={form.station} onChange={(e) => set("station", e.target.value)} className="field mt-1 !rounded-xl !py-2 text-sm">{STATIONS.map(([id, l]) => <option key={id} value={id}>{l}</option>)}</select>
              </label>
              <label className="block"><span className="text-xs font-extrabold">Category</span>
                <select value={form.categoryId} onChange={(e) => { set("categoryId", e.target.value); setNewCat(""); }} className="field mt-1 !rounded-xl !py-2 text-sm"><option value="">None</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
              </label>
              <label className="block"><span className="text-xs font-extrabold">or a new category</span><Input value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder="Drinks" className="mt-1 !rounded-xl !py-2 text-sm" /></label>
              <label className="block sm:col-span-2"><span className="text-xs font-extrabold">Description</span><textarea value={form.description} onChange={(e) => set("description", e.target.value)} rows={2} placeholder="What is in it, how it is served" className="field mt-1 !rounded-xl !py-2 text-sm" /></label>
              <div className="block"><span className="text-xs font-extrabold">Barcode (optional)</span>
                <div className="mt-1 flex gap-1.5"><Input value={form.barcode} onChange={(e) => set("barcode", e.target.value)} inputMode="numeric" className="min-w-0 flex-1 !rounded-xl !py-2 text-sm" />
                  <button type="button" onClick={() => setScanning(true)} aria-label="Scan a barcode with the camera" className="flex shrink-0 items-center gap-1 rounded-xl border-2 border-ink bg-butter px-3 text-xs font-extrabold"><ScanBarcode size={15} /> Scan</button></div>
              </div>
              <label className="block"><span className="text-xs font-extrabold">Stock (blank = not tracked)</span><Input value={form.stock} onChange={(e) => set("stock", e.target.value.replace(/\D/g, ""))} inputMode="numeric" className="mt-1 !rounded-xl !py-2 text-sm" /></label>
            </div>

            <div className="mt-4 flex flex-wrap gap-4 text-sm font-bold">
              <label className="flex items-center gap-2"><input type="checkbox" checked={form.isExtra} onChange={(e) => set("isExtra", e.target.checked)} className="h-4 w-4" /> This is an extra (add-on)</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={form.isAvailable} onChange={(e) => set("isAvailable", e.target.checked)} className="h-4 w-4" /> Available to order</label>
            </div>

            {note && !formErr && <p className="mt-4 rounded-xl border-2 border-ink bg-sky px-3 py-2 text-sm font-bold">{note}</p>}
            {formErr && <p className="mt-4 flex items-center gap-2 rounded-xl border-2 border-ink bg-blush px-3 py-2 text-sm font-bold"><AlertCircle size={15} /> {formErr}</p>}
            <button onClick={save} disabled={busy} className="mt-5 w-full rounded-2xl border-2 border-ink bg-butter py-3 text-sm font-extrabold shadow-[3px_3px_0_#0b130f] transition hover:-translate-y-0.5 disabled:opacity-60">{busy ? "Saving…" : form.id ? "Save changes" : "Add dish"}</button>
          </div>
        </div>
      )}
      {scanning && <BarcodeScanner onScan={(c) => { void scanned(c); return { ok: true, label: c }; }} onClose={() => setScanning(false)} />}
    </div>
  );
}
