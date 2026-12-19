"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, Copy, Pencil, Plus, Trash2, Users } from "lucide-react";
import type { Decor, TableRow, TableShape, TableState } from "@/lib/db";
import { useSession } from "@/components/SessionProvider";
import { play } from "@/lib/sounds";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";

const W = 1000, H = 640, SNAP = 10;
const DRAFT = "pasta.floor.draft";

const TABLE_TEXT: Record<string, string> = { available: "Free", occupied: "Taken", cleaning: "Being cleaned", reserved: "Booked", unavailable: "Not in use" };
const TILE_BUTTONS: [TableState, string][] = [["available", "Free"], ["occupied", "Taken"], ["cleaning", "Being cleaned"]];
const STATES: { id: TableState; label: string; tone: string }[] = [
  { id: "available", label: "Free", tone: "bg-white" },
  { id: "reserved", label: "Booked", tone: "bg-lilac" },
  { id: "occupied", label: "Taken", tone: "bg-tangerine/70" },
  { id: "cleaning", label: "Being cleaned", tone: "bg-sky" },
  { id: "unavailable", label: "Not in use", tone: "bg-neutral-200" },
];
const DECOR_KINDS: { id: Decor["kind"]; label: string; tone: string; w: number; h: number }[] = [
  { id: "bar", label: "Bar", tone: "bg-tangerine/40", w: 260, h: 80 },
  { id: "kitchen", label: "Kitchen", tone: "bg-lilac/60", w: 260, h: 160 },
  { id: "entrance", label: "Entrance", tone: "bg-sky/70", w: 140, h: 50 },
  { id: "restroom", label: "Restroom", tone: "bg-butter", w: 110, h: 110 },
  { id: "wall", label: "Wall", tone: "bg-ink", w: 300, h: 14 },
  { id: "plant", label: "Plant", tone: "bg-sun/50", w: 60, h: 60 },
  { id: "label", label: "Label", tone: "bg-transparent", w: 160, h: 40 },
];
const decorTone = (k: Decor["kind"]) => DECOR_KINDS.find((d) => d.id === k)!.tone;

/** One table on the plan. `key` is stable across edits even for tables that are not saved yet. */
type Item = { key: string; id?: string; label: string; zone: string; capacity: number; x: number; y: number; w: number; h: number; shape: TableShape; state?: TableState; version?: number };
type Plan = { tables: Item[]; decor: Decor[] };
type Sel = { kind: "table" | "decor"; key: string } | null;
type Drag = { sel: NonNullable<Sel>; mode: "move" | "resize"; sx: number; sy: number; ox: number; oy: number; ow: number; oh: number };

const snap = (n: number) => Math.round(n / SNAP) * SNAP;
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const uid = () => Math.random().toString(36).slice(2, 9);

/** Tables that were never positioned (older data) get a tidy grid so nothing sits on top of anything else. */
function place(rows: TableRow[]): Item[] {
  return rows.map((t, i) => ({
    key: t.id, id: t.id, label: t.label, zone: t.zone, capacity: t.capacity, state: t.state, version: t.version, shape: t.shape ?? "square",
    w: t.w ?? 100, h: t.h ?? 100, x: t.x ?? 40 + (i % 6) * 150, y: t.y ?? 40 + Math.floor(i / 6) * 150,
  }));
}
const shapeOf = (s: TableShape, size: number) => (s === "wide" ? { w: Math.round(size * 1.8), h: size } : { w: size, h: size });
const layoutOf = (p: Plan) => JSON.stringify([p.tables.map((t) => [t.key, t.label, t.zone, t.capacity, t.x, t.y, t.w, t.h, t.shape]), p.decor]);

export default function Tables() {
  const { user, laravel } = useSession();
  const canEdit = laravel && (user.role === "owner" || user.role === "manager");
  const [live, setLive] = useState<Plan>({ tables: [], decor: [] });
  const [loaded, setLoaded] = useState(false);
  const [msg, setMsg] = useState("");
  const [pop, setPop] = useState<string | null>(null);
  const [draft, setDraft] = useState<Plan | null>(null); // non-null while editing
  const [restored, setRestored] = useState(false);
  const [sel, setSel] = useState<Sel>(null);
  const [saving, setSaving] = useState(false);
  const [hasDraft, setHasDraft] = useState(false);
  const [count, setCount] = useState("");
  const [seats, setSeats] = useState("4");
  const [showLayout, setShowLayout] = useState(false);
  const canvas = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const editing = draft !== null;

  const load = useCallback(async () => {
    const r = await fetch("/api/floor");
    if (!r.ok) return;
    const d = await r.json();
    setLive({ tables: place(d.tables ?? []), decor: d.decor ?? [] });
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (editing) return;
    const first = setTimeout(load, 0);
    const t = setInterval(load, 3000);
    return () => { clearTimeout(first); clearInterval(t); };
  }, [load, editing]);

  // Drafts: an unsaved layout survives a refresh, a closed tab or a phone lock until it is saved or discarded.
  useEffect(() => {
    try {
      if (draft && layoutOf(draft) !== layoutOf(live)) localStorage.setItem(DRAFT, JSON.stringify(draft));
      else if (draft) localStorage.removeItem(DRAFT);
      setHasDraft(!!localStorage.getItem(DRAFT)); // eslint-disable-line react-hooks/set-state-in-effect
    } catch { /* storage blocked */ }
  }, [draft, live]);

  function startEdit() {
    setShowLayout(true);
    let saved: Plan | null = null;
    try { saved = JSON.parse(localStorage.getItem(DRAFT) ?? "null"); } catch { /* corrupt draft */ }
    setRestored(!!saved); setDraft(saved ?? structuredClone(live)); setSel(null); setPop(null); setMsg("");
  }
  function discard() {
    try { localStorage.removeItem(DRAFT); } catch { /* nothing to clear */ }
    setDraft(null); setSel(null); setRestored(false); setMsg(""); setHasDraft(false);
  }
  async function save() {
    if (!draft) return;
    setSaving(true); setMsg("");
    const tables = draft.tables.map((t) => ({ id: t.id, label: t.label, zone: t.zone, capacity: t.capacity, x: t.x, y: t.y, w: t.w, h: t.h, shape: t.shape }));
    const r = await fetch("/api/floor", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tables, decor: draft.decor }) });
    const d = await r.json().catch(() => ({}));
    setSaving(false);
    if (!r.ok) { play("error"); return setMsg(d.error ?? "Could not save the table layout."); }
    play("success");
    try { localStorage.removeItem(DRAFT); } catch { /* ignore */ }
    setLive({ tables: place(d.tables ?? []), decor: d.decor ?? [] });
    setDraft(null); setSel(null); setRestored(false); setHasDraft(false);
  }

  async function setState(t: Item, state: TableState) {
    setMsg("");
    const r = await fetch(`/api/tables/${t.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ state, expectedVersion: t.version }) });
    if (r.status === 409) { play("error"); setMsg((await r.json()).error); } else play("pop");
    setPop(null); load();
  }

  /* ---------- editing ---------- */
  const edit = (fn: (p: Plan) => Plan) => setDraft((d) => (d ? fn(d) : d));
  const nextLabel = (rows: Item[]) => { let n = rows.length + 1; while (rows.some((t) => t.label === String(n))) n++; return String(n); };
  function addTable(shape: TableShape) {
    const key = `n-${uid()}`;
    edit((p) => ({ ...p, tables: [...p.tables, { key, label: nextLabel(p.tables), zone: p.tables.at(-1)?.zone ?? "Indoor", capacity: shape === "wide" ? 6 : shape === "round" ? 4 : 2, x: 440, y: 260, ...shapeOf(shape, 100), shape }] }));
    setSel({ kind: "table", key });
  }
  function addDecor(kind: Decor["kind"]) {
    const k = DECOR_KINDS.find((d) => d.id === kind)!;
    const id = `d-${uid()}`;
    edit((p) => ({ ...p, decor: [...p.decor, { id, kind, label: kind === "wall" || kind === "plant" ? "" : k.label, x: 380, y: 200, w: k.w, h: k.h }] }));
    setSel({ kind: "decor", key: id });
  }
  const patchTable = (key: string, v: Partial<Item>) => edit((p) => ({ ...p, tables: p.tables.map((t) => (t.key === key ? { ...t, ...v } : t)) }));
  const patchDecor = (id: string, v: Partial<Decor>) => edit((p) => ({ ...p, decor: p.decor.map((d) => (d.id === id ? { ...d, ...v } : d)) }));
  function remove() {
    if (!sel) return;
    edit((p) => (sel.kind === "table" ? { ...p, tables: p.tables.filter((t) => t.key !== sel.key) } : { ...p, decor: p.decor.filter((d) => d.id !== sel.key) }));
    setSel(null);
  }
  function duplicate() {
    if (!sel) return;
    if (sel.kind === "table") {
      const t = draft?.tables.find((x) => x.key === sel.key);
      if (!t) return;
      const key = `n-${uid()}`;
      edit((p) => ({ ...p, tables: [...p.tables, { ...t, key, id: undefined, state: undefined, version: undefined, label: nextLabel(p.tables), x: clamp(t.x + 30, 0, W - t.w), y: clamp(t.y + 30, 0, H - t.h) }] }));
      setSel({ kind: "table", key });
    } else {
      const d = draft?.decor.find((x) => x.id === sel.key);
      if (!d) return;
      const id = `d-${uid()}`;
      edit((p) => ({ ...p, decor: [...p.decor, { ...d, id, x: clamp(d.x + 30, 0, W - d.w), y: clamp(d.y + 30, 0, H - d.h) }] }));
      setSel({ kind: "decor", key: id });
    }
  }

  function down(e: React.PointerEvent, s: NonNullable<Sel>, mode: Drag["mode"]) {
    if (!draft) return;
    e.stopPropagation();
    const it = s.kind === "table" ? draft.tables.find((t) => t.key === s.key) : draft.decor.find((d) => d.id === s.key);
    if (!it) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { sel: s, mode, sx: e.clientX, sy: e.clientY, ox: it.x, oy: it.y, ow: it.w, oh: it.h };
    setSel(s);
  }
  function move(e: React.PointerEvent) {
    const d = drag.current, box = canvas.current?.getBoundingClientRect();
    if (!d || !box) return;
    const dx = ((e.clientX - d.sx) / box.width) * W, dy = ((e.clientY - d.sy) / box.height) * H;
    const apply = (it: { w: number; h: number }) =>
      d.mode === "move"
        ? { x: clamp(snap(d.ox + dx), 0, W - it.w), y: clamp(snap(d.oy + dy), 0, H - it.h) }
        : { w: clamp(snap(d.ow + dx), 20, W - d.ox), h: clamp(snap(d.oh + dy), 10, H - d.oy) };
    if (d.sel.kind === "table") edit((p) => ({ ...p, tables: p.tables.map((t) => (t.key === d.sel.key ? { ...t, ...apply(t) } : t)) }));
    else edit((p) => ({ ...p, decor: p.decor.map((x) => (x.id === d.sel.key ? { ...x, ...apply(x) } : x)) }));
  }
  const up = () => { drag.current = null; };

  const shown = editing ? draft! : live;
  const zones = useMemo(() => [...new Set(shown.tables.map((t) => t.zone))], [shown.tables]);
  const selTable = sel?.kind === "table" ? draft?.tables.find((t) => t.key === sel.key) : undefined;
  const selDecor = sel?.kind === "decor" ? draft?.decor.find((d) => d.id === sel.key) : undefined;
  const dupLabel = (t: Item) => shown.tables.some((o) => o.key !== t.key && o.label === t.label);

  const cx = (v: number) => `${v / (W / 100)}%`, cy = (v: number) => `${v / (H / 100)}%`;
  const fs = (w: number, h: number) => `${(Math.min(w, h) * 0.34) / 10}cqw`;

  /** Numbers the tables 1 to N for the restaurant. Existing tables keep their status and seats; tables above N must be free. */
  async function setUpTables() {
    const n = Number(count);
    if (!Number.isInteger(n) || n < 1 || n > 200) return setMsg("Type how many tables you have, from 1 to 200.");
    const byLabel = new Map(live.tables.map((t) => [t.label, t]));
    const above = live.tables.filter((t) => !(Number(t.label) >= 1 && Number(t.label) <= n));
    if (above.some((t) => t.state && t.state !== "available")) return setMsg("Some tables above that number are in use. Mark them Free first, then lower the count.");
    const tables = [];
    for (let i = 1; i <= n; i++) {
      const old = byLabel.get(String(i));
      tables.push({ id: old?.id, label: String(i), zone: old?.zone ?? "Main", capacity: old?.capacity ?? Number(seats), x: 40 + ((i - 1) % 6) * 150, y: 40 + Math.floor((i - 1) / 6) * 150, w: old?.w ?? 100, h: old?.h ?? 100, shape: old?.shape ?? "square" });
    }
    setSaving(true); setMsg("");
    const r = await fetch("/api/floor", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tables, decor: live.decor }) });
    const d = await r.json().catch(() => ({}));
    setSaving(false);
    if (!r.ok) { play("error"); return setMsg(d.error ?? "Could not save your tables."); }
    play("success"); setCount("");
    setLive({ tables: place(d.tables ?? []), decor: d.decor ?? [] });
  }

  return (
    <div className="p-4 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Tables</h1>
          <p className="mt-1 max-w-xl text-sm font-medium text-ink/75">{editing ? "Drag the tables to where they really are. Nothing changes for staff until you save." : "Tap a table's button to mark it Free, Taken or Being cleaned."}</p>
        </div>
        {canEdit && !editing && showLayout && <button onClick={startEdit} className="flex items-center gap-2 rounded-2xl border-2 border-ink bg-butter px-4 py-2.5 text-sm font-extrabold shadow-[3px_3px_0_#0b130f] transition hover:-translate-y-0.5"><Pencil size={15} /> {hasDraft ? "Continue editing" : "Edit table layout"}</button>}
        {!editing && !showLayout && live.tables.length > 0 && <button onClick={() => setShowLayout(true)} className="rounded-2xl border-2 border-ink bg-white px-4 py-2.5 text-sm font-extrabold">Show the room layout (optional)</button>}
        {editing && (
          <div className="flex gap-2">
            <button onClick={discard} disabled={saving} className="rounded-2xl border-2 border-ink bg-white px-4 py-2.5 text-sm font-extrabold">Discard</button>
            <button onClick={save} disabled={saving} className="rounded-2xl border-2 border-ink bg-butter px-4 py-2.5 text-sm font-extrabold shadow-[3px_3px_0_#0b130f] disabled:opacity-60">{saving ? "Saving…" : "Save table layout"}</button>
          </div>
        )}
      </div>

      {canEdit && !editing && (
        <Card className="mt-4 gap-3 p-4 sm:p-5">
          <p className="text-base font-extrabold">How many tables do you have?</p>
          <p className="text-sm font-medium text-ink/75">Type the number. We number them 1, 2, 3 and so on. You can change this later.</p>
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-xs font-extrabold">Number of tables
              <Input inputMode="numeric" placeholder="e.g. 12" value={count} onChange={(e) => setCount(e.target.value.replace(/\D/g, ""))} className="h-11 w-36 text-base" />
            </label>
            <label className="flex flex-col gap-1 text-xs font-extrabold">Seats per new table
              <select value={seats} onChange={(e) => setSeats(e.target.value)} className="field h-11 w-36">
                {["2", "4", "6", "8"].map((v) => <option key={v} value={v}>{v} people</option>)}
              </select>
            </label>
            <button onClick={setUpTables} disabled={saving || !count} className="h-11 rounded-2xl border-2 border-ink bg-forest px-5 text-sm font-extrabold text-white disabled:opacity-50">{saving ? "Saving…" : "Set up my tables"}</button>
          </div>
        </Card>
      )}
      {editing && <p className="mt-2 text-[11px] font-bold text-ink/70">Drafts save automatically on this device.{restored && " Draft restored."}</p>}
      {!editing && (
        <div className="mt-4 flex flex-wrap gap-2">
          {STATES.map((s) => <span key={s.id} className={`flex items-center gap-1.5 rounded-full border-2 border-ink px-3 py-1 text-[11px] font-extrabold ${s.tone}`}>{s.label} · {live.tables.filter((t) => t.state === s.id).length}</span>)}
        </div>
      )}
      {msg && <p className="pop mt-4 flex items-center gap-2 rounded-xl border-2 border-ink bg-blush px-3 py-2 text-sm font-bold"><AlertCircle size={15} /> {msg}</p>}

      {editing && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-extrabold uppercase tracking-widest text-ink/70">Add table</span>
          {([["square", "Square"], ["round", "Round"], ["wide", "Long"]] as const).map(([s, l]) => <button key={s} onClick={() => addTable(s)} className="flex items-center gap-1 rounded-xl border-2 border-ink bg-white px-3 py-1.5 text-xs font-extrabold hover:bg-cream"><Plus size={13} /> {l}</button>)}
          <span className="ml-2 text-[10px] font-extrabold uppercase tracking-widest text-ink/70">Add area</span>
          {DECOR_KINDS.map((k) => <button key={k.id} onClick={() => addDecor(k.id)} className="rounded-xl border-2 border-ink bg-white px-2.5 py-1.5 text-xs font-extrabold hover:bg-cream">{k.label}</button>)}
        </div>
      )}

      {!editing && !showLayout && live.tables.length > 0 && (
        <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {[...live.tables].sort((a, b) => Number(a.label) - Number(b.label)).map((t) => {
            const now = t.state ?? "available";
            return (
              <Card key={t.key} className="gap-3 p-4">
                <div className="flex items-baseline justify-between">
                  <p className="text-2xl font-extrabold">Table {t.label}</p>
                  <span className="text-sm font-semibold text-ink/70">{t.capacity} people</span>
                </div>
                <p className="text-sm font-extrabold">{TABLE_TEXT[now] ?? now}</p>
                <div className="grid grid-cols-3 gap-2">
                  {TILE_BUTTONS.map(([st, label]) => (
                    <button key={st} onClick={() => setState(t, st)} disabled={now === st} className="rounded-xl border-2 border-ink px-2 py-2 text-xs font-extrabold transition hover:bg-cream disabled:bg-ink disabled:text-white">{label}</button>
                  ))}
                </div>
              </Card>
            );
          })}
        </div>
      )}
      {loaded && !editing && live.tables.length === 0 && live.decor.length === 0 && (
        <Card className="mt-6 px-6 py-10 text-center p-4">
          <p className="text-lg font-extrabold">No tables yet</p>
          <p className="mx-auto mt-1 max-w-sm text-sm font-medium text-ink/75">{canEdit ? "Draw your restaurant: add tables, a bar, the kitchen and the entrance, and place them where they really are." : "Ask a manager to draw the table layout."}</p>
          {canEdit && <button onClick={startEdit} className="mt-4 rounded-2xl border-2 border-ink bg-butter px-4 py-2.5 text-sm font-extrabold shadow-[3px_3px_0_#0b130f]">Draw the table layout</button>}
        </Card>
      )}

      {showLayout && (editing || live.tables.length > 0 || live.decor.length > 0) && (
        <div className="mt-4 overflow-hidden rounded-3xl border-2 border-ink bg-white" style={{ containerType: "inline-size" }}>
          <div
            ref={canvas} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerDown={() => { setSel(null); setPop(null); }}
            className="relative w-full select-none"
            style={{ aspectRatio: `${W} / ${H}`, backgroundImage: editing ? "radial-gradient(circle, rgba(11,19,15,.18) 1.2px, transparent 1.4px)" : undefined, backgroundSize: editing ? `${(SNAP * 5) / (W / 100)}% ${(SNAP * 5) / (H / 100)}%` : undefined, touchAction: editing ? "none" : "auto" }}
          >
            {shown.decor.map((d) => {
              const on = sel?.kind === "decor" && sel.key === d.id;
              return (
                <div key={d.id} onPointerDown={editing ? (e) => down(e, { kind: "decor", key: d.id }, "move") : undefined}
                  className={`absolute flex items-center justify-center rounded-lg border-2 ${d.kind === "label" ? "border-dashed border-ink/30" : "border-ink/70"} ${decorTone(d.kind)} ${editing ? "cursor-move" : ""} ${on ? "ring-2 ring-forest" : ""}`}
                  style={{ left: cx(d.x), top: cy(d.y), width: cx(d.w), height: cy(d.h), touchAction: "none" }}>
                  {d.kind !== "wall" && <span className="truncate px-1 font-extrabold uppercase tracking-wide text-ink/70" style={{ fontSize: "1.6cqw" }}>{d.label}</span>}
                  {editing && on && <span onPointerDown={(e) => down(e, { kind: "decor", key: d.id }, "resize")} className="absolute -bottom-2 -right-2 h-5 w-5 cursor-nwse-resize rounded-full border-2 border-ink bg-sun" />}
                </div>
              );
            })}

            {shown.tables.map((t) => {
              const on = sel?.kind === "table" && sel.key === t.key;
              const st = STATES.find((s) => s.id === t.state) ?? STATES[0];
              return (
                <div key={t.key} className="absolute" style={{ left: cx(t.x), top: cy(t.y), width: cx(t.w), height: cy(t.h), zIndex: on || pop === t.key ? 20 : 1 }}>
                  <button
                    onPointerDown={editing ? (e) => down(e, { kind: "table", key: t.key }, "move") : (e) => e.stopPropagation()}
                    onClick={!editing ? () => setPop(pop === t.key ? null : t.key) : undefined}
                    aria-label={`Table ${t.label}${t.state ? `, ${t.state}` : ""}`}
                    className={`flex h-full w-full flex-col items-center justify-center border-2 border-ink text-center leading-none transition ${t.shape === "round" ? "rounded-full" : "rounded-2xl"} ${editing ? "cursor-move bg-white" : st.tone} ${on ? "ring-2 ring-forest ring-offset-1" : ""} ${editing && dupLabel(t) ? "!bg-blush" : ""}`}
                    style={{ touchAction: "none", fontSize: fs(t.w, t.h) }}>
                    <span className="font-extrabold">{t.label}</span>
                    <span className="mt-[0.2em] flex items-center gap-[0.2em] font-bold text-ink/70" style={{ fontSize: "0.5em" }}><Users style={{ width: "1em", height: "1em" }} /> {t.capacity}</span>
                  </button>
                  {editing && on && <span onPointerDown={(e) => down(e, { kind: "table", key: t.key }, "resize")} className="absolute -bottom-2 -right-2 h-5 w-5 cursor-nwse-resize rounded-full border-2 border-ink bg-sun" />}
                  {!editing && pop === t.key && t.id && (
                    <div onPointerDown={(e) => e.stopPropagation()} className="pop absolute left-1/2 top-full z-30 mt-1 grid w-32 -translate-x-1/2 gap-1 rounded-xl border-2 border-ink bg-white p-1.5 shadow-[3px_3px_0_#0b130f]" style={{ fontSize: "12px" }}>
                      {STATES.filter((s) => s.id !== t.state).map((s) => <button key={s.id} data-sound="off" onClick={() => setState(t, s.id)} className={`rounded-lg px-2 py-1.5 text-left text-xs font-extrabold hover:brightness-95 ${s.tone}`}>{s.label}</button>)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {editing && (
        <Card className="mt-4 p-4">
          {!selTable && !selDecor && <p className="text-sm font-bold text-ink/70">Tap a table or area on the plan to rename it, change its size or delete it.</p>}
          {selTable && (
            <div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <label className="block"><span className="text-xs font-extrabold">Table name</span><Input value={selTable.label} onChange={(e) => patchTable(selTable.key, { label: e.target.value.slice(0, 20) })} className="mt-1 !rounded-xl !py-2 text-sm" />{dupLabel(selTable) && <span className="text-[11px] font-bold text-red-600">Another table has this name</span>}</label>
                <label className="block"><span className="text-xs font-extrabold">Zone</span><Input list="zones" value={selTable.zone} onChange={(e) => patchTable(selTable.key, { zone: e.target.value.slice(0, 40) })} className="mt-1 !rounded-xl !py-2 text-sm" /><datalist id="zones">{zones.map((z) => <option key={z} value={z} />)}</datalist></label>
                <label className="block"><span className="text-xs font-extrabold">Seats</span><Input value={selTable.capacity} inputMode="numeric" onChange={(e) => patchTable(selTable.key, { capacity: clamp(Number(e.target.value.replace(/\D/g, "")) || 1, 1, 60) })} className="mt-1 !rounded-xl !py-2 text-sm" /></label>
                <label className="block"><span className="text-xs font-extrabold">Shape</span><select value={selTable.shape} onChange={(e) => { const shape = e.target.value as TableShape; patchTable(selTable.key, { shape, ...shapeOf(shape, Math.min(selTable.w, selTable.h)) }); }} className="field mt-1 !rounded-xl !py-2 text-sm"><option value="square">Square</option><option value="round">Round</option><option value="wide">Long</option></select></label>
                <div className="flex items-end gap-2">
                  <button onClick={duplicate} className="flex items-center gap-1 rounded-xl border-2 border-ink px-3 py-2 text-xs font-extrabold hover:bg-cream"><Copy size={13} /> Copy</button>
                  <button onClick={remove} className="flex items-center gap-1 rounded-xl border-2 border-ink px-3 py-2 text-xs font-extrabold hover:bg-blush"><Trash2 size={13} /> Delete</button>
                </div>
              </div>
              {selTable.state && selTable.state !== "available" && <p className="mt-2 text-[11px] font-bold text-ink/70">This table is {selTable.state} right now, so it can be moved or renamed but not deleted until it is free.</p>}
            </div>
          )}
          {selDecor && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <label className="block"><span className="text-xs font-extrabold">Type</span><select value={selDecor.kind} onChange={(e) => patchDecor(selDecor.id, { kind: e.target.value as Decor["kind"] })} className="field mt-1 !rounded-xl !py-2 text-sm">{DECOR_KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</select></label>
              <label className="block"><span className="text-xs font-extrabold">Text on it</span><Input value={selDecor.label} onChange={(e) => patchDecor(selDecor.id, { label: e.target.value.slice(0, 40) })} className="mt-1 !rounded-xl !py-2 text-sm" /></label>
              <div className="flex items-end gap-2 sm:col-span-2">
                <button onClick={duplicate} className="flex items-center gap-1 rounded-xl border-2 border-ink px-3 py-2 text-xs font-extrabold hover:bg-cream"><Copy size={13} /> Copy</button>
                <button onClick={remove} className="flex items-center gap-1 rounded-xl border-2 border-ink px-3 py-2 text-xs font-extrabold hover:bg-blush"><Trash2 size={13} /> Delete</button>
              </div>
            </div>
          )}
        </Card>
      )}

      {!editing && zones.length > 1 && <p className="mt-3 text-xs font-bold text-ink/70">Zones: {zones.join(" · ")}</p>}
    </div>
  );
}
