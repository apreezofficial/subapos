"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChefHat, Megaphone } from "lucide-react";
import { type Order, type Ticket } from "@/lib/db";
import { play, speak } from "@/lib/sounds";
import { useSession } from "@/components/SessionProvider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

/** Orders placed before call numbers existed fall back to the last 3 digits of the id. */
const tagOf = (o: Order) => o.tag || o.id.slice(-3);

type Card = { order: Order; ticket: Ticket };

export default function Kitchen() {
  const SLUG = useSession().business.slug;
  const [orders, setOrders] = useState<Order[]>([]);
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
  const mins = (c: Card) => Math.max(0, Math.floor((now - (c.ticket.status === "preparing" ? c.ticket.startedAt ?? c.order.paidAt : c.order.paidAt)) / 60000));

  const toCook = cards.filter((c) => c.ticket.status !== "ready").sort((a, b) => a.order.paidAt - b.order.paidAt);
  const toHand = cards.filter((c) => c.ticket.status === "ready");
  const ticketTitle = (o: Order) => (o.table ? `Table ${o.table}` : o.fulfilment === "delivery" ? "Delivery" : "Takeaway");

  return (
    <div className="mx-auto max-w-3xl p-4 sm:p-7">
      <h1 className="text-3xl font-extrabold tracking-tight">Kitchen</h1>
      <p className="mt-1 text-base font-medium text-ink/75">Paid orders appear here. Press the big button when you start, and again when the food is ready.</p>

      {!toCook.length && !toHand.length && (
        <div className="mt-12 flex flex-col items-center text-center">
          <ChefHat size={56} strokeWidth={1.5} className="text-ink/40" />
          <p className="mt-4 text-lg font-bold text-ink/75">Nothing to cook right now.</p>
          <p className="text-base text-ink/70">New orders will show here by themselves.</p>
        </div>
      )}

      {!!toCook.length && (
        <section className="mt-8">
          <h2 className="text-xl font-extrabold">Cook these now ({toCook.length})</h2>
          <div className="mt-3 space-y-4">
            {toCook.map(({ order: o, ticket: t }) => {
              const m = mins({ order: o, ticket: t });
              const started = t.status === "preparing";
              return (
                <Card key={`${o.id}-${t.station}`} className="gap-4 p-5">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="rounded-2xl bg-ink px-4 py-2 text-3xl font-extrabold text-sun">#{tagOf(o)}</span>
                    <span className="text-2xl font-extrabold">{ticketTitle(o)}</span>
                    <span className="ml-auto rounded-full bg-cream px-3 py-1 text-base font-bold">{started ? "Cooking" : "New"} · {m} min ago</span>
                  </div>
                  <ul className="space-y-1 text-xl font-bold">
                    {t.lines.map((l, i) => <li key={i}><span className="text-tangerine">{l.qty} ×</span> {l.name}</li>)}
                  </ul>
                  {o.note && <p className="rounded-xl bg-butter px-4 py-3 text-base font-bold">Note: {o.note}</p>}
                  <Button data-sound="off" onClick={() => advance(o, t)} className="h-16 w-full text-xl font-extrabold">
                    {started ? "Food is ready" : "Start cooking"}
                  </Button>
                </Card>
              );
            })}
          </div>
        </section>
      )}

      {!!toHand.length && (
        <section className="mt-10">
          <h2 className="text-xl font-extrabold">Ready to hand over ({toHand.length})</h2>
          <div className="mt-3 space-y-4">
            {toHand.map(({ order: o, ticket: t }) => (
              <Card key={`${o.id}-${t.station}`} className="gap-3 p-5">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="rounded-2xl bg-leaf px-4 py-2 text-3xl font-extrabold text-ink">#{tagOf(o)}</span>
                  <span className="text-xl font-extrabold">{ticketTitle(o)}</span>
                </div>
                {o.status === "ready" ? (
                  <Button data-sound="off" onClick={() => callOut(o)} className="h-14 w-full bg-sun text-lg font-extrabold text-ink hover:bg-sun/90"><Megaphone size={18} /> Call out #{tagOf(o)}</Button>
                ) : (
                  <p className="text-base font-bold text-ink/75">Waiting for the other part of this order.</p>
                )}
              </Card>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
