"use client";
import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Check, ExternalLink, KeyRound, PackageCheck } from "lucide-react";
import type { Order } from "@/lib/db";
import { play } from "@/lib/sounds";
import { useSession } from "@/components/SessionProvider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";


export default function Pickup() {
  const SLUG = useSession().business.slug;
  const [orders, setOrders] = useState<Order[]>([]);
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<Record<string, { ok: boolean; text: string }>>({});

  const load = useCallback(() => fetch(`/api/orders?store=${SLUG}`).then((r) => r.json()).then((d) => setOrders(d.orders ?? [])).catch(() => {}), [SLUG]);
  useEffect(() => {
    const first = setTimeout(load, 0);
    const t = setInterval(load, 3000);
    return () => { clearTimeout(first); clearInterval(t); };
  }, [load]);

  async function confirm(o: Order) {
    const r = await fetch(`/api/orders/${o.id}/handover`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: codes[o.id] ?? "" }) });
    const d = await r.json();
    if (r.ok) { play("delivery"); setMsg((m) => ({ ...m, [o.id]: { ok: true, text: "Handed over" } })); }
    else { play("error"); setMsg((m) => ({ ...m, [o.id]: { ok: false, text: d.error } })); }
    load();
  }

  const ready = orders.filter((o) => o.status === "ready");
  const cooking = orders.filter((o) => o.status === "placed" || o.status === "preparing");
  const done = orders.filter((o) => o.status === "picked_up").slice(0, 6);

  return (
    <div className="p-4 sm:p-7">
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Collect orders</h1>
      <p className="mt-1 max-w-xl text-sm font-medium text-ink/75">Orders that are ready. Ask the customer for their pickup code, type it in and confirm.</p>
          <p className="mt-1 max-w-xl text-sm font-medium text-ink/75">Ready orders waiting for collection. Ask for the customer&apos;s pickup code, then confirm the handover.</p>
        </div>
        <Button asChild variant="outline" size="sm"><a href={`/s/${SLUG}/screen`} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Open public screen</a></Button>
      </div>

      <h2 className="mt-6 text-xs font-extrabold uppercase tracking-widest text-ink/70">Ready · {ready.length}</h2>
      {!ready.length && <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-ink/70"><PackageCheck size={18} /> Nothing waiting. Ready orders show up here.</p>}
      <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {ready.map((o) => (
          <Card key={o.id} className="pop gap-3 rounded-2xl p-4">
            <div className="flex items-center gap-3">
              <span className="rounded-2xl border-2 border-ink bg-ink px-3 py-1.5 text-3xl font-extrabold leading-none text-sun">#{o.tag}</span>
              <div className="min-w-0 flex-1"><p className="truncate font-extrabold">{o.customer.name}</p><p className="text-xs font-semibold capitalize text-ink/70">{o.table ? `Table ${o.table}` : o.fulfilment} · {o.id}</p></div>
            </div>
            <ul className="mt-3 space-y-0.5 text-sm font-semibold">{o.lines.slice(0, 4).map((l) => <li key={l.itemId}><span className="font-extrabold text-tangerine">{l.qty}×</span> {l.name}</li>)}{o.lines.length > 4 && <li className="text-ink/70">+ {o.lines.length - 4} more</li>}</ul>
            <div className="mt-3 flex items-center gap-2">
              <div className="relative flex-1">
                <KeyRound size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink/70" />
                <Input value={codes[o.id] ?? ""} onChange={(e) => setCodes((c) => ({ ...c, [o.id]: e.target.value.replace(/\D/g, "").slice(0, 4) }))} onKeyDown={(e) => e.key === "Enter" && confirm(o)} inputMode="numeric" placeholder="Code" aria-label={`Pickup code for #${o.tag}`} className="!rounded-xl !py-2 !pl-9 text-sm font-extrabold tracking-[0.3em]" />
              </div>
              <Button size="sm" data-sound="off" onClick={() => confirm(o)}>Confirm</Button>
            </div>
            {msg[o.id] && <p className={`mt-2 flex items-center gap-1.5 text-xs font-bold ${msg[o.id].ok ? "text-forest" : "text-red-600"}`}>{msg[o.id].ok ? <Check size={13} /> : <AlertCircle size={13} />} {msg[o.id].text}</p>}
          </Card>
        ))}
      </div>

      <h2 className="mt-8 text-xs font-extrabold uppercase tracking-widest text-ink/70">In the kitchen · {cooking.length}</h2>
      <div className="mt-3 flex flex-wrap gap-2">{cooking.map((o) => <span key={o.id} className="rounded-full border-2 border-ink bg-butter px-3 py-1 text-sm font-extrabold">#{o.tag}</span>)}{!cooking.length && <span className="text-sm font-semibold text-ink/70">None</span>}</div>

      {done.length > 0 && (
        <>
          <h2 className="mt-8 text-xs font-extrabold uppercase tracking-widest text-ink/70">Recently collected</h2>
          <ul className="mt-3 space-y-1.5">{done.map((o) => <li key={o.id} className="text-sm font-semibold text-ink/75">#{o.tag} · {o.customer.name} · collected {o.handover ? new Date(o.handover.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""} by {o.handover?.by}</li>)}</ul>
        </>
      )}
    </div>
  );
}
