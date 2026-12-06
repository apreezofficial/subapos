"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChefHat, Megaphone, Timer } from "lucide-react";
import { STATIONS, type Order, type Station, type Ticket } from "@/lib/db";
import { play, speak } from "@/lib/sounds";
import { useSession } from "@/components/SessionProvider";

/** Orders placed before call numbers existed fall back to the last 3 digits of the id. */
const tagOf = (o: Order) => o.tag || o.id.slice(-3);
const NEXT: Record<string, string> = { queued: "Start", preparing: "Mark ready" };
const COLS = [["queued", "Queued", "bg-sun"], ["preparing", "Preparing", "bg-tangerine"], ["ready", "Ready", "bg-leaf"]] as const;
const stationLabel = (s: Station) => STATIONS.find((x) => x.id === s)?.label ?? s;

type Card = { order: Order; ticket: Ticket };

export default function Kitchen() {
  const SLUG = useSession().business.slug;
  const [orders, setOrders] = useState<Order[]>([]);
  const [station, setStation] = useState<Station | "all">("all");
  const [now, setNow] = useState(0);
  const prev = useRef<Record<string, string> | null>(null);

  const load = useCallback(() => fetch(`/api/orders?store=${SLUG}`).then((r) => r.json()).then((d) => {
    const list: Order[] = d.orders ?? [];
    const before = prev.current;
    if (before) {
      if (list.some((o) => !(o.id in before))) play("newOrder");
      for (const o of list) if (before[o.id] && before[o.id] !== "ready" && o.status === "ready") {
        play("bell");
        setTimeout(() => speak(`Order ${Number(tagOf(o)) || tagOf(o)}, ${o.customer.name}, is ready`), 800);
      }
    }
    prev.current = Object.fromEntries(list.map((o) => [o.id, o.status]));
    setOrders(list);
  }).catch(() => {}), [SLUG]);

  useEffect(() => {
    const first = setTimeout(() => { setNow(Date.now()); load(); }, 0);
    const t = setInterval(load, 3000);
    const clock = setInterval(() => setNow(Date.now()), 5000);
    return () => { clearTimeout(first); clearInterval(t); clearInterval(clock); };
  }, [load]);

  const advance = async (o: Order, t: Ticket) => {
    play(t.status === "preparing" ? "bell" : "whoosh");
    await fetch(`/api/orders/${o.id}/tickets/${t.station}`, { method: "PATCH" });
    load();
  };
  const callOut = (o: Order) => {
    play("bell");
    setTimeout(() => speak(`Order ${Number(tagOf(o)) || tagOf(o)}, ${o.customer.name}, is ready`), 700);
  };

  const live = orders.filter((o) => o.status !== "picked_up");
  const cards: Card[] = live.flatMap((order) => order.tickets.map((ticket) => ({ order, ticket })));
  const count = (s: Station | "all") => cards.filter((c) => s === "all" || c.ticket.station === s).filter((c) => c.ticket.status !== "ready").length;
  const shown = cards.filter((c) => station === "all" || c.ticket.station === station);
  const mins = (c: Card) => Math.max(0, Math.floor((now - (c.ticket.status === "preparing" ? c.ticket.startedAt ?? c.order.paidAt : c.order.paidAt)) / 60000));

  return (
    <div className="p-4 sm:p-7">
      <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-widest text-forest"><span className="pulse-ring h-2 w-2 rounded-full bg-leaf" /> Kitchen display · live · paid orders only</p>
      <h1 className="text-3xl font-extrabold tracking-tight">{live.length} active order{live.length === 1 ? "" : "s"}</h1>

      <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto" role="group" aria-label="Station">
        {([["all", "All stations"], ...STATIONS.map((s) => [s.id, s.label])] as [Station | "all", string][]).map(([id, label]) => (
          <button key={id} onClick={() => setStation(id)} className={`flex shrink-0 items-center gap-2 rounded-full border-2 border-ink px-4 py-1.5 text-sm font-extrabold transition hover:-translate-y-0.5 ${station === id ? "bg-ink text-white" : "bg-white"}`}>
            {label}<span className={`rounded-full px-2 text-xs ${station === id ? "bg-sun text-ink" : "bg-butter"}`}>{count(id)}</span>
          </button>
        ))}
      </div>

      {!shown.length && (
        <div className="mt-16 flex flex-col items-center text-center text-ink/35">
          <ChefHat size={56} strokeWidth={1.5} className="float" />
          <p className="mt-4 font-bold">The kitchen is quiet. Paid orders will appear here.</p>
        </div>
      )}

      <div className="mt-6 grid gap-5 lg:grid-cols-3">
        {COLS.map(([status, label, bg]) => {
          const list = shown.filter((c) => c.ticket.status === status).sort((a, b) => a.order.paidAt - b.order.paidAt);
          return (
            <div key={status} className="rounded-3xl bg-white/60 p-3">
              <p className={`mb-3 flex items-center justify-between rounded-full border-2 border-ink px-4 py-1.5 text-sm font-extrabold ${bg}`}>{label}<span className="rounded-full bg-white px-2 text-xs">{list.length}</span></p>
              <div className="space-y-3">
                {list.map(({ order: o, ticket: t }) => {
                  const m = mins({ order: o, ticket: t });
                  const orderReady = o.status === "ready";
                  return (
                    <div key={`${o.id}-${t.station}`} className="pop nb bg-white p-4 !rounded-2xl">
                      <div className="flex items-center gap-3">
                        <span className="flex min-w-[64px] items-center justify-center rounded-2xl border-2 border-ink bg-ink px-3 py-1.5 text-2xl font-extrabold leading-none text-sun">#{tagOf(o)}</span>
                        <div className="min-w-0 flex-1 text-xs">
                          <b className="block text-forest">{stationLabel(t.station)}</b>
                          <span className="font-semibold capitalize text-ink/50">{o.table ? `Table ${o.table}` : o.fulfilment}</span>
                        </div>
                        {t.status !== "ready" && <span className={`flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-extrabold ${m >= 10 ? "bg-blush" : "bg-butter"}`}><Timer size={11} /> {m}m</span>}
                      </div>
                      <p className="mt-2 text-lg font-extrabold leading-tight">{o.customer.name}</p>
                      <ul className="my-3 space-y-1">{t.lines.map((l, i) => <li key={i} className="flex gap-2 text-sm font-semibold"><span className="font-extrabold text-tangerine">{l.qty}×</span>{l.name}</li>)}</ul>
                      {o.note && t.status !== "ready" && <p className="mb-3 rounded-xl bg-butter px-3 py-2 text-xs font-semibold">Note: {o.note}</p>}
                      {o.tickets.length > 1 && (
                        <div className="mb-3 flex flex-wrap gap-1">{o.tickets.filter((x) => x.station !== t.station).map((x) => <span key={x.station} className="rounded-full border border-ink/25 px-2 py-0.5 text-[10px] font-bold text-ink/55">{stationLabel(x.station)}: {x.status}</span>)}</div>
                      )}
                      <div className="flex gap-2">
                        {t.status !== "ready" && <button data-sound="off" onClick={() => advance(o, t)} className="btn btn-green btn-sm flex-1">{NEXT[t.status]}</button>}
                        {t.status === "ready" && !orderReady && <p className="flex-1 rounded-full bg-mint px-3 py-2 text-center text-xs font-extrabold text-forest">Waiting for other stations</p>}
                        {orderReady && <button data-sound="off" onClick={() => callOut(o)} className="btn btn-sun btn-sm flex-1" aria-label={`Call out order ${tagOf(o)}`}><Megaphone size={14} /> Call out #{tagOf(o)}</button>}
                      </div>
                    </div>
                  );
                })}
                {!list.length && <p className="px-2 py-6 text-center text-xs font-semibold text-ink/35">Nothing here</p>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
