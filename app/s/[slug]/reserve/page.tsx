"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { AlertCircle, CalendarClock, Check } from "lucide-react";
import { play } from "@/lib/sounds";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";

type Booking = { id: number; name: string; party_size: number; starts_at: string; status: string; timezone?: string };

const MINE = (slug: string) => `pastapos:booking:${slug}`;

/** A guest asks for a table. The restaurant confirms it; nothing is ordered or charged here. */
export default function Reserve() {
  const { slug } = useParams<{ slug: string }>();
  const [f, setF] = useState({ name: "", phone: "", party: "2", at: "", notes: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [mine, setMine] = useState<{ token: string; booking: Booking; policy: string | null } | null>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(MINE(slug)) ?? "null");
      if (saved?.token) api(`/api/public/reservation/${saved.token}`).then((r) => { if (r.ok) setMine({ token: saved.token, booking: r.data.reservation, policy: r.data.policy ?? null }); });
    } catch { /* no saved booking */ }
  }, [slug]);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(""); setBusy(true);
    const r = await api(`/api/public/reserve/${slug}`, "POST", { name: f.name, phone: f.phone, party_size: Number(f.party), starts_at: f.at, notes: f.notes || undefined });
    setBusy(false);
    if (!r.ok) { play("error"); return setErr(r.error); }
    play("success");
    try { localStorage.setItem(MINE(slug), JSON.stringify({ token: r.data.token })); } catch { /* private mode */ }
    setMine({ token: r.data.token, booking: r.data.reservation, policy: r.data.policy ?? null });
  }
  async function cancel() {
    if (!mine) return;
    const r = await api(`/api/public/reservation/${mine.token}`, "DELETE");
    if (!r.ok) { play("error"); return setErr(r.error); }
    play("pop"); setMine({ ...mine, booking: r.data.reservation });
  }

  // Shown in the restaurant's own time zone, the one the time was booked in.
  const when = (iso: string, tz = "Africa/Accra") => new Date(iso).toLocaleString("en-GH", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: tz });
  const STATUS: Record<string, string> = { requested: "We have your request. The restaurant will confirm it shortly.", confirmed: "Your table is confirmed.", arrived: "You are checked in.", completed: "Thank you for visiting.", cancelled: "This booking was cancelled.", no_show: "This booking was marked as missed." };

  return (
    <main className="flex min-h-dvh items-start justify-center bg-cream px-4 py-10">
      <Card className="w-full max-w-md p-6 p-4">
        <Link href={`/s/${slug}`} className="text-sm font-bold underline">Back to the menu</Link>
        <h1 className="mt-4 flex items-center gap-2 text-2xl font-extrabold tracking-tight"><CalendarClock size={22} /> Book a table</h1>
        {mine ? (
          <div className="mt-4 space-y-3">
            <p className="flex items-start gap-2 text-sm font-bold"><Check size={16} className="mt-0.5 shrink-0 text-forest" /> {STATUS[mine.booking.status] ?? mine.booking.status}</p>
            <p className="rounded-xl bg-cream p-3 text-sm font-semibold">{mine.booking.name}, party of {mine.booking.party_size}<br />{when(mine.booking.starts_at, mine.booking.timezone)}</p>
            <p className="text-xs font-medium text-ink/60">Booking a table does not order food. Order and pay as usual when you arrive.</p>
            {mine.policy && <p className="text-xs font-medium text-ink/60">{mine.policy}</p>}
            {err && <p role="alert" className="flex items-center gap-2 text-sm font-bold text-red-700"><AlertCircle size={15} /> {err}</p>}
            {["requested", "confirmed"].includes(mine.booking.status) && <Button variant="outline" size="sm" onClick={cancel}>Cancel this booking</Button>}
            {["cancelled", "completed", "no_show"].includes(mine.booking.status) && <Button size="sm" onClick={() => { try { localStorage.removeItem(MINE(slug)); } catch { /* ignore */ } setMine(null); }}>Make another booking</Button>}
          </div>
        ) : (
          <form onSubmit={submit} className="mt-4 space-y-3">
            <p className="text-sm font-medium text-ink/60">Tell us when you would like to come. We will confirm and choose your table. Nothing is charged.</p>
            <Input  required placeholder="Your name" aria-label="Your name" autoComplete="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            <Input  required type="tel" inputMode="tel" placeholder="Phone (we may call to confirm)" aria-label="Phone" autoComplete="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
            <div className="grid grid-cols-2 gap-3">
              <Input  required inputMode="numeric" placeholder="Guests" aria-label="Number of guests" value={f.party} onChange={(e) => setF({ ...f, party: e.target.value.replace(/\D/g, "") })} />
              <Input  required type="datetime-local" aria-label="Date and time" value={f.at} onChange={(e) => setF({ ...f, at: e.target.value })} />
            </div>
            <textarea className="field" rows={2} maxLength={300} placeholder="Anything we should know? (optional)" aria-label="Notes" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
            {err && <p role="alert" className="flex items-center gap-2 text-sm font-bold text-red-700"><AlertCircle size={15} /> {err}</p>}
            <Button disabled={busy || !f.name || !f.phone || !f.at || !Number(f.party)} className="w-full !py-3.5">{busy ? "Sending…" : "Ask for this table"}</Button>
          </form>
        )}
      </Card>
    </main>
  );
}
