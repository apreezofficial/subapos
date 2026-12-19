"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, Check, ClipboardList, Package, Plus, Truck } from "lucide-react";
import { play } from "@/lib/sounds";
import { api, ghs, toMinor } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";

type Ing = { id: number; name: string; unit: string; stock_qty: string; low_at: string | null; cost_minor: number | null; low: boolean; reserved: number; value_minor: number };
type Prod = { id: string; name: string };
type RLine = { ingredient_id: number; quantity: string; ingredient?: { name: string; unit: string } };
type Supplier = { id: number; name: string };
type POLine = { id: number; ingredient_id: number; quantity: string; received_quantity: string; unit_cost_minor: number; ingredient?: { name: string; unit: string } };
type PO = { id: number; reference: string; status: string; invoice_number: string | null; supplier?: { name: string }; lines: POLine[] };

const field = "rounded-xl border-2 border-ink bg-white px-3 py-2 text-sm font-semibold outline-none focus:ring-4 focus:ring-forest/20";
const card = "rounded-2xl border-2 border-ink bg-white p-4";
const num = (v: string | number) => String(Number(v));

/** Ingredients, recipes and purchasing. Stock only changes through the ledger: receipts, waste, adjustments, counts and sales. */
export default function Inventory() {
  const [tab, setTab] = useState<"stock" | "recipes" | "buy">("stock");
  const [ings, setIngs] = useState<Ing[]>([]);
  const [summary, setSummary] = useState({ low: 0, value: 0 });
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    const r = await api("/api/x/inventory/ingredients");
    if (!r.ok) { setErr(r.error); return; }
    setErr(""); setIngs(r.data.data ?? []); setSummary({ low: r.data.low_count ?? 0, value: r.data.stock_value_minor ?? 0 });
  }, []);
  useEffect(() => { const t = setTimeout(load, 0); return () => clearTimeout(t); }, [load]);

  const done = (msg: string) => { play("pop"); setErr(""); setNote(msg); load(); };
  const bad = (msg: string) => { play("error"); setNote(""); setErr(msg); };

  return (
    <div className="p-4 sm:p-7">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Ingredients</h1>
      <p className="mt-1 max-w-xl text-sm font-medium text-ink/75">What you buy and use in the kitchen: rice, oil, meat and so on. Dishes can use these automatically.</p>
      <p className="mt-1 max-w-2xl text-sm font-medium text-ink/75">Ingredients, what each dish uses, and what you buy. Every change is written to a ledger that cannot be edited, so the numbers can always be explained.</p>

      <div role="tablist" aria-label="Inventory sections" className="mt-4 flex gap-2 overflow-x-auto">
        {([["stock", "Ingredients", Package], ["recipes", "What each dish uses", ClipboardList], ["buy", "Buying from suppliers", Truck]] as const).map(([k, label, Icon]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`flex shrink-0 items-center gap-1.5 rounded-full border-2 border-ink px-4 py-2 text-sm font-extrabold ${tab === k ? "bg-ink text-white" : "bg-white"}`}><Icon size={15} /> {label}</button>
        ))}
      </div>

      {err && <p role="alert" className="mt-4 flex items-center gap-2 text-sm font-bold text-red-700"><AlertCircle size={16} /> {err}</p>}
      {note && !err && <p role="status" className="mt-4 flex items-center gap-2 text-sm font-bold text-forest"><Check size={16} /> {note}</p>}

      {tab === "stock" && <Stock ings={ings} summary={summary} done={done} bad={bad} />}
      {tab === "recipes" && <Recipes ings={ings} done={done} bad={bad} />}
      {tab === "buy" && <Buying ings={ings} done={done} bad={bad} />}
    </div>
  );
}

type Cb = { done: (m: string) => void; bad: (m: string) => void };

function Stock({ ings, summary, done, bad }: { ings: Ing[]; summary: { low: number; value: number } } & Cb) {
  const [f, setF] = useState({ name: "", unit: "kg", opening: "", low: "", cost: "" });
  const [open, setOpen] = useState<number | null>(null);
  const [m, setM] = useState({ type: "receipt", qty: "", reason: "", cost: "" });
  const [ledger, setHistory] = useState<{ id: number; type: string; quantity: string; balance_after: string; reason: string | null; created_at: string }[]>([]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const r = await api("/api/x/inventory/ingredients", "POST", { name: f.name, unit: f.unit, opening_qty: f.opening ? Number(f.opening) : undefined, low_at: f.low ? Number(f.low) : null, cost_minor: f.cost ? toMinor(f.cost) : null });
    if (!r.ok) return bad(r.error);
    setF({ name: "", unit: f.unit, opening: "", low: "", cost: "" }); done("Ingredient added.");
  }
  async function move(i: Ing, e: React.FormEvent) {
    e.preventDefault();
    const r = await api(`/api/x/inventory/ingredients/${i.id}/movements`, "POST", { type: m.type, quantity: Number(m.qty), reason: m.reason || undefined, unit_cost_minor: m.type === "receipt" && m.cost ? toMinor(m.cost) : undefined });
    if (!r.ok) return bad(r.error);
    setM({ type: m.type, qty: "", reason: "", cost: "" }); done("Recorded."); showHistory(i.id);
  }
  async function showHistory(id: number) { const r = await api(`/api/x/inventory/ingredients/${id}/movements`); setHistory(r.data.data ?? []); }

  return (
    <>
      <section className="mt-5 grid grid-cols-2 gap-3 sm:max-w-md">
        <Card className={card}><p className="text-xs font-bold text-ink/70">Running low</p><p className={`mt-1 text-2xl font-extrabold ${summary.low ? "text-red-700" : ""}`}>{summary.low}</p></Card>
        <Card className={card}><p className="text-xs font-bold text-ink/70">Stock value</p><p className="mt-1 text-2xl font-extrabold">{ghs(summary.value)}</p></Card>
      </section>

      <form onSubmit={add} className={`${card} mt-5 grid gap-2 sm:grid-cols-3 xl:grid-cols-6`}>
        <input className={`${field} xl:col-span-2`} required placeholder="New ingredient" aria-label="Ingredient name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <select className={field} aria-label="Unit" value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })}>{["kg", "g", "l", "ml", "pcs"].map((u) => <option key={u}>{u}</option>)}</select>
        <Input className={field} inputMode="decimal" placeholder="Opening stock" aria-label="Opening stock" value={f.opening} onChange={(e) => setF({ ...f, opening: e.target.value.replace(/[^\d.]/g, "") })} />
        <Input className={field} inputMode="decimal" placeholder="Warn me at" aria-label="Low stock level" value={f.low} onChange={(e) => setF({ ...f, low: e.target.value.replace(/[^\d.]/g, "") })} />
        <Input className={field} inputMode="decimal" placeholder="Cost per unit GH₵" aria-label="Cost per unit" value={f.cost} onChange={(e) => setF({ ...f, cost: e.target.value.replace(/[^\d.]/g, "") })} />
        <Button size="sm" className="sm:col-span-3 xl:col-span-6 xl:w-fit"><Plus size={14} /> Add ingredient</Button>
      </form>

      <ul className="mt-4 space-y-3">
        {ings.map((i) => (
          <li key={i.id} className={card}>
            <button className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 text-left" aria-expanded={open === i.id} onClick={() => { setOpen(open === i.id ? null : i.id); if (open !== i.id) showHistory(i.id); }}>
              <span className="min-w-0 flex-1 font-extrabold">{i.name}</span>
              <span className={`text-lg font-extrabold ${i.low ? "text-red-700" : ""}`}>{num(i.stock_qty)} {i.unit}</span>
              {i.low && <span className="rounded-full border-2 border-ink bg-blush px-2 py-0.5 text-[11px] font-extrabold">Low</span>}
              <span className="text-xs font-semibold text-ink/70">{i.reserved ? `${num(i.reserved)} held for open checkouts · ` : ""}{i.cost_minor ? `${ghs(i.cost_minor)} per ${i.unit} · ` : ""}worth {ghs(i.value_minor)}</span>
            </button>
            {open === i.id && (
              <div className="mt-3 grid gap-4 border-t-2 border-dashed border-ink/20 pt-3 lg:grid-cols-2">
                <form onSubmit={(e) => move(i, e)} className="flex flex-wrap items-end gap-2">
                  <select className={field} aria-label="What happened" value={m.type} onChange={(e) => setM({ ...m, type: e.target.value })}>
                    <option value="receipt">Stock received</option><option value="waste">Wasted or spoiled</option><option value="count">Counted on the shelf</option><option value="adjustment">Correction (+ or −)</option>
                  </select>
                  <input className={`${field} w-28`} required inputMode="decimal" placeholder={m.type === "count" ? "Counted" : "Amount"} aria-label="Amount" value={m.qty} onChange={(e) => setM({ ...m, qty: e.target.value.replace(m.type === "adjustment" ? /[^\d.-]/g : /[^\d.]/g, "") })} />
                  {m.type === "receipt" && <input className={`${field} w-32`} inputMode="decimal" placeholder="Cost per unit" aria-label="Cost per unit" value={m.cost} onChange={(e) => setM({ ...m, cost: e.target.value.replace(/[^\d.]/g, "") })} />}
                  {m.type !== "receipt" && m.type !== "count" && <input className={`${field} min-w-0 flex-1`} required placeholder="Reason (required)" aria-label="Reason" value={m.reason} onChange={(e) => setM({ ...m, reason: e.target.value })} />}
                  <Button size="sm">Record</Button>
                </form>
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-widest text-ink/70">History</p>
                  <ul className="mt-1 max-h-48 divide-y-2 divide-dashed divide-ink/15 overflow-y-auto text-xs font-semibold">
                    {ledger.map((l) => (
                      <li key={l.id} className="flex flex-wrap gap-x-3 py-1.5"><span className="w-28 capitalize">{l.type.replace("_", " ")}</span><span className={Number(l.quantity) < 0 ? "text-red-700" : "text-forest"}>{Number(l.quantity) > 0 ? "+" : ""}{num(l.quantity)}</span><span className="text-ink/70">balance {num(l.balance_after)}</span><span className="min-w-0 flex-1 truncate text-ink/70">{l.reason}</span></li>
                    ))}
                    {!ledger.length && <li className="py-2 text-ink/70">No movements yet.</li>}
                  </ul>
                </div>
              </div>
            )}
          </li>
        ))}
        {!ings.length && <li className="py-8 text-center text-sm font-semibold text-ink/70">No ingredients yet. Add the first one above.</li>}
      </ul>
    </>
  );
}

function Recipes({ ings, done, bad }: { ings: Ing[] } & Cb) {
  const [prods, setProds] = useState<Prod[]>([]);
  const [pid, setPid] = useState("");
  const [lines, setLines] = useState<RLine[]>([]);
  useEffect(() => { api("/api/menu").then((r) => setProds((r.data.products ?? []).map((p: Prod) => ({ id: p.id, name: p.name })))); }, []);
  useEffect(() => { if (!pid) return; api(`/api/x/inventory/recipes/${pid}`).then((r) => setLines((r.data.data ?? []).map((l: RLine) => ({ ingredient_id: l.ingredient_id, quantity: num(l.quantity) })))); }, [pid]);
  const used = useMemo(() => new Set(lines.map((l) => l.ingredient_id)), [lines]);

  async function save() {
    const r = await api(`/api/x/inventory/recipes/${pid}`, "PUT", { lines: lines.map((l) => ({ ingredient_id: l.ingredient_id, quantity: Number(l.quantity) })) });
    if (!r.ok) return bad(r.error);
    done(lines.length ? "Recipe saved. This dish now uses stock when it sells." : "Recipe removed.");
  }
  return (
    <section className={`${card} mt-5`}>
      <p className="text-xs font-medium text-ink/70">Pick a dish and say what one portion uses. A dish with a recipe takes its ingredients out of stock when it is paid for, and cannot be ordered once an ingredient runs out. A dish with no recipe is never blocked.</p>
      <select className={`${field} mt-3 w-full max-w-sm`} aria-label="Dish" value={pid} onChange={(e) => setPid(e.target.value)}>
        <option value="">Choose a dish</option>{prods.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      {pid && (
        <div className="mt-4 space-y-2">
          {lines.map((l, i) => {
            const ing = ings.find((x) => x.id === l.ingredient_id);
            return (
              <div key={l.ingredient_id} className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate font-bold">{ing?.name ?? "Ingredient"}</span>
                <input className={`${field} w-24`} inputMode="decimal" aria-label={`Amount of ${ing?.name}`} value={l.quantity} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, quantity: e.target.value.replace(/[^\d.]/g, "") } : x)))} />
                <span className="w-8 text-xs font-bold text-ink/70">{ing?.unit}</span>
                <Button variant="outline" size="sm" type="button" aria-label={`Remove ${ing?.name}`} onClick={() => setLines(lines.filter((_, j) => j !== i))} className="!px-3">Remove</Button>
              </div>
            );
          })}
          <select className={field} aria-label="Add an ingredient" value="" onChange={(e) => { const id = Number(e.target.value); if (id) setLines([...lines, { ingredient_id: id, quantity: "1" }]); }}>
            <option value="">Add an ingredient…</option>{ings.filter((i) => !used.has(i.id)).map((i) => <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>)}
          </select>
          <div><Button size="sm" onClick={save}  disabled={lines.some((l) => !Number(l.quantity))}>Save recipe</Button></div>
        </div>
      )}
    </section>
  );
}

function Buying({ ings, done, bad }: { ings: Ing[] } & Cb) {
  const [sups, setSups] = useState<Supplier[]>([]);
  const [pos, setPos] = useState<PO[]>([]);
  const [sName, setSName] = useState("");
  const [draft, setDraft] = useState<{ supplier: string; lines: { ingredient_id: number; quantity: string; cost: string }[] }>({ supplier: "", lines: [] });
  const [recv, setRecv] = useState<Record<number, string>>({});
  const [inv, setInv] = useState("");

  const load = useCallback(async () => {
    const [s, p] = await Promise.all([api("/api/x/suppliers"), api("/api/x/purchase-orders")]);
    setSups(s.data.data ?? []); setPos(p.data.data ?? []);
  }, []);
  useEffect(() => { const t = setTimeout(load, 0); return () => clearTimeout(t); }, [load]);

  async function addSupplier(e: React.FormEvent) { e.preventDefault(); const r = await api("/api/x/suppliers", "POST", { name: sName }); if (!r.ok) return bad(r.error); setSName(""); done("Supplier added."); load(); }
  async function createPO() {
    const r = await api("/api/x/purchase-orders", "POST", { supplier_id: Number(draft.supplier), lines: draft.lines.map((l) => ({ ingredient_id: l.ingredient_id, quantity: Number(l.quantity), unit_cost_minor: toMinor(l.cost) })) });
    if (!r.ok) return bad(r.error);
    setDraft({ supplier: "", lines: [] }); done("Purchase order saved as a draft."); load();
  }
  async function act(id: number, action: string, body?: unknown, msg = "Done.") { const r = await api(`/api/x/purchase-orders/${id}/${action}`, "POST", body ?? {}); if (!r.ok) return bad(r.error); done(msg); load(); }

  return (
    <>
      <form onSubmit={addSupplier} className={`${card} mt-5 flex max-w-md gap-2`}>
        <input className={`${field} min-w-0 flex-1`} required placeholder="New supplier" aria-label="Supplier name" value={sName} onChange={(e) => setSName(e.target.value)} />
        <Button size="sm" className="shrink-0">Add</Button>
      </form>

      <section className={`${card} mt-4`}>
        <h2 className="font-extrabold">New purchase order</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          <select className={field} aria-label="Supplier" value={draft.supplier} onChange={(e) => setDraft({ ...draft, supplier: e.target.value })}><option value="">Supplier</option>{sups.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
          <select className={field} aria-label="Add an ingredient" value="" onChange={(e) => { const id = Number(e.target.value); if (id) setDraft({ ...draft, lines: [...draft.lines, { ingredient_id: id, quantity: "1", cost: "" }] }); }}>
            <option value="">Add an ingredient…</option>{ings.filter((i) => !draft.lines.some((l) => l.ingredient_id === i.id)).map((i) => <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>)}
          </select>
        </div>
        {draft.lines.map((l, i) => (
          <div key={l.ingredient_id} className="mt-2 flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate font-bold">{ings.find((x) => x.id === l.ingredient_id)?.name}</span>
            <input className={`${field} w-24`} inputMode="decimal" aria-label="Quantity" value={l.quantity} onChange={(e) => setDraft({ ...draft, lines: draft.lines.map((x, j) => (j === i ? { ...x, quantity: e.target.value.replace(/[^\d.]/g, "") } : x)) })} />
            <input className={`${field} w-28`} inputMode="decimal" placeholder="Cost GH₵" aria-label="Unit cost" value={l.cost} onChange={(e) => setDraft({ ...draft, lines: draft.lines.map((x, j) => (j === i ? { ...x, cost: e.target.value.replace(/[^\d.]/g, "") } : x)) })} />
          </div>
        ))}
        <Button size="sm" onClick={createPO} disabled={!draft.supplier || !draft.lines.length || draft.lines.some((l) => !Number(l.quantity) || l.cost === "")} className="mt-3">Save draft</Button>
      </section>

      <ul className="mt-4 space-y-3">
        {pos.map((p) => (
          <li key={p.id} className={card}>
            <div className="flex flex-wrap items-center gap-2"><b className="flex-1">{p.reference} <span className="font-semibold text-ink/70">{p.supplier?.name}</span></b><span className="rounded-full border-2 border-ink px-2.5 py-0.5 text-xs font-extrabold capitalize">{p.status}</span></div>
            <ul className="mt-2 divide-y-2 divide-dashed divide-ink/15 text-sm">
              {p.lines.map((l) => (
                <li key={l.id} className="flex flex-wrap items-center gap-2 py-1.5">
                  <span className="min-w-0 flex-1 font-bold">{l.ingredient?.name}</span>
                  <span className="text-xs font-semibold text-ink/70">{num(l.received_quantity)} of {num(l.quantity)} {l.ingredient?.unit} · {ghs(l.unit_cost_minor)}</span>
                  {p.status === "ordered" && Number(l.received_quantity) < Number(l.quantity) && <input className={`${field} w-24 !py-1`} inputMode="decimal" placeholder="Arrived" aria-label={`Received ${l.ingredient?.name}`} value={recv[l.id] ?? ""} onChange={(e) => setRecv({ ...recv, [l.id]: e.target.value.replace(/[^\d.]/g, "") })} />}
                </li>
              ))}
            </ul>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {p.status === "draft" && <Button size="sm" onClick={() => act(p.id, "order", {}, "Sent to the supplier.")}>Mark as ordered</Button>}
              {p.status === "ordered" && <>
                <input className={`${field} w-40 !py-1.5`} placeholder="Supplier invoice no." aria-label="Supplier invoice number" value={inv} onChange={(e) => setInv(e.target.value)} />
                <Button size="sm" onClick={() => { const lines = p.lines.filter((l) => Number(recv[l.id])).map((l) => ({ id: l.id, quantity: Number(recv[l.id]) })); act(p.id, "receive", { invoice_number: inv || undefined, lines }, "Goods received into stock."); setRecv({}); }} disabled={!p.lines.some((l) => Number(recv[l.id]))}>Receive</Button>
              </>}
              {(p.status === "draft" || p.status === "ordered") && <Button variant="outline" size="sm" onClick={() => act(p.id, "cancel", {}, "Order cancelled.")}>Cancel</Button>}
              {p.invoice_number && <span className="text-xs font-semibold text-ink/70">Invoice {p.invoice_number}</span>}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
