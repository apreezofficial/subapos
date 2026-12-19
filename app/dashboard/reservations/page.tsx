"use client";
import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Check, UserCheck } from "lucide-react";
import { play } from "@/lib/sounds";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Tbl = { id: number; label: string; capacity: number };
type Res = { id: number; name: string; phone: string; party_size: number; starts_at: string; ends_at: string; status: string; notes: string | null; source: string; floor_table_id: number | null; table?: Tbl | null };

const field = "rounded-xl border-2 border-ink bg-white px-3 py-2 text-sm font-semibold outline-none focus:ring-4 focus:ring-forest/20";
const card = "rounded-2xl border-2 border-ink bg-white p-4";
const TONE: Record<string, string> = { requested: "bg-sun/60", confirmed: "bg-forest/20", arrived: "bg-leaf/40", completed: "bg-ink/10", cancelled: "bg-blush", no_show: "bg-blush" };
// The server reads a typed time as the restaurant's local time, and times come back as exact instants shown in that zone.
const clock = (iso: string, tz: string) => new Date(iso).toLocaleTimeString("en-GH", { hour: "2-digit", minute: "2-digit", timeZone: tz });

/** Tables booked for a day. A booking holds a table; it never orders food. */
export default function Reservations() {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [rows, setRows] = useState<Res[]>([]);
  const [tables, setTables] = useState<Tbl[]>([]);
  const [tz, setTz] = useState("Africa/Accra");
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [f, setF] = useState({ name: "", phone: "", party: "2", at: "", table: "" });

  const load = useCallback(async () => {
    const [r, t] = await Promise.all([api(`/api/x/reservations?date=${date}`), api("/api/tables")]);
    if (!r.ok) { setErr(r.error); return; }
    setErr(""); setTz(r.data.timezone ?? "Africa/Accra"); setRows(r.data.data ?? []); setTables((t.data.tables ?? t.data.data ?? []).map((x: Tbl) => ({ id: Number(x.id), label: x.label, capacity: x.capacity })));
  }, [date]);
  useEffect(() => { const t = setTimeout(load, 0); return () => clearTimeout(t); }, [load]);

  const ok = (m: string) => { play("pop"); setErr(""); setNote(m); load(); };
  const no = (m: string) => { play("error"); setNote(""); setErr(m); };

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const r = await api("/api/x/reservations", "POST", { name: f.name, phone: f.phone, party_size: Number(f.party), starts_at: f.at, floor_table_id: f.table ? Number(f.table) : null });
    if (!r.ok) return no(r.error);
    setF({ ...f, name: "", phone: "" }); ok("Booked.");
  }
  async function act(id: number, action: string, msg: string) { const r = await api(`/api/x/reservations/${id}/${action}`, "POST", {}); if (!r.ok) return no(r.error); ok(msg); }
  async function seat(id: number, table: string) { const r = await api(`/api/x/reservations/${id}`, "PUT", { floor_table_id: table ? Number(table) : null }); if (!r.ok) return no(r.error); ok("Table set."); }

  return (
    <div className="p-4 sm:p-7">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Table bookings</h1>
      <p className="mt-1 max-w-xl text-sm font-medium text-ink/75">Guests who asked to book a table. Confirm them, choose their table, and mark them when they arrive.</p>
      <p className="mt-1 max-w-2xl text-sm font-medium text-ink/75">Tables booked for the day. A booking holds a table but does not order any food; the guest orders and pays as usual when they arrive.</p>
      <input type="date" className={`${field} mt-4`} aria-label="Day" value={date} onChange={(e) => setDate(e.target.value)} />

      {err && <p role="alert" className="mt-4 flex items-center gap-2 text-sm font-bold text-red-700"><AlertCircle size={16} /> {err}</p>}
      {note && !err && <p role="status" className="mt-4 flex items-center gap-2 text-sm font-bold text-forest"><Check size={16} /> {note}</p>}

      <form onSubmit={add} className={`${card} mt-5 grid gap-2 sm:grid-cols-2 xl:grid-cols-6`}>
        <Input className={field} required placeholder="Guest name" aria-label="Guest name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <Input className={field} required inputMode="tel" placeholder="Phone" aria-label="Phone" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
        <Input className={field} required inputMode="numeric" placeholder="Guests" aria-label="Number of guests" value={f.party} onChange={(e) => setF({ ...f, party: e.target.value.replace(/\D/g, "") })} />
        <Input className={field} required type="datetime-local" aria-label="Date and time" value={f.at} onChange={(e) => setF({ ...f, at: e.target.value })} />
        <select className={field} aria-label="Table" value={f.table} onChange={(e) => setF({ ...f, table: e.target.value })}><option value="">Choose a table later</option>{tables.map((t) => <option key={t.id} value={t.id}>{t.label} (seats {t.capacity})</option>)}</select>
        <Button size="sm"  disabled={!f.name || !f.phone || !f.at || !Number(f.party)}>Book</Button>
      </form>

      <ul className="mt-4 space-y-3">
        {rows.map((x) => (
          <li key={x.id} className={card}>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <b className="text-lg">{clock(x.starts_at, tz)}</b>
              <span className="min-w-0 flex-1"><b>{x.name}</b> <span className="text-xs font-semibold text-ink/70">party of {x.party_size} · {x.phone}{x.source === "public" ? " · online request" : ""}</span></span>
              <span className="text-sm font-bold">{x.table ? `Table ${x.table.label}` : "No table yet"}</span>
              <span className={`rounded-full border-2 border-ink px-2.5 py-0.5 text-xs font-extrabold ${TONE[x.status] ?? ""}`}>{x.status.replace("_", " ")}</span>
            </div>
            {x.notes && <p className="mt-1 text-xs font-semibold text-ink/70">Note: {x.notes}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {["requested", "confirmed"].includes(x.status) && (
                <select className={`${field} !py-1.5`} aria-label={`Table for ${x.name}`} value={x.floor_table_id ?? ""} onChange={(e) => seat(x.id, e.target.value)}><option value="">No table</option>{tables.map((t) => <option key={t.id} value={t.id}>{t.label} (seats {t.capacity})</option>)}</select>
              )}
              {x.status === "requested" && <Button size="sm" onClick={() => act(x.id, "confirm", "Confirmed.")}>Confirm</Button>}
              {x.status === "confirmed" && <Button size="sm" onClick={() => act(x.id, "arrive", "Checked in.")}><UserCheck size={14} /> Arrived</Button>}
              {x.status === "arrived" && <Button size="sm" onClick={() => act(x.id, "complete", "Done.")}>Finished</Button>}
              {x.status === "confirmed" && <Button variant="outline" size="sm" onClick={() => act(x.id, "no_show", "Marked as no-show.")}>No-show</Button>}
              {["requested", "confirmed", "arrived"].includes(x.status) && <Button variant="outline" size="sm" onClick={() => act(x.id, "cancel", "Cancelled.")}>Cancel</Button>}
            </div>
          </li>
        ))}
        {!rows.length && !err && <li className="py-8 text-center text-sm font-semibold text-ink/70">No bookings on this day.</li>}
      </ul>
    </div>
  );
}
