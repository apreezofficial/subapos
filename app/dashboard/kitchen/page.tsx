"use client";
import { useEffect, useRef, useState } from "react";
import { ChefHat, Megaphone } from "lucide-react";
import type { Order } from "@/lib/db";
import { play, speak } from "@/lib/sounds";

const SLUG = "a-plus-restaurant";
const NEXT: Record<string, string> = { placed: "Start preparing", preparing: "Mark ready", ready: "Mark picked up" };
/** Orders placed before call numbers existed fall back to the last 3 digits of the id. */
const tagOf = (o: Order) => o.tag || o.id.slice(-3);
const COLS = [["placed", "Placed", "bg-sun"], ["preparing", "Preparing", "bg-tangerine"], ["ready", "Ready", "bg-leaf"]] as const;

export default function Kitchen() {
  const [orders, setOrders] = useState<Order[]>([]);
  const known = useRef<Set<string> | null>(null);
  const load = () => fetch(`/api/orders?store=${SLUG}`).then((r) => r.json()).then((d) => {
    const list: Order[] = d.orders ?? [];
    if (known.current && list.some((o) => !known.current!.has(o.id))) play("newOrder");
    known.current = new Set(list.map((o) => o.id));
    setOrders(list);
  }).catch(() => {});
  useEffect(() => {
    load();
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, []);
  const callOut = (o: Order) => {
    play("bell");
    setTimeout(() => speak(`Order ${Number(tagOf(o)) || tagOf(o)}, ${o.customer.name}, is ready`), 700);
  };
  const advance = async (o: Order) => {
    play(o.status === "preparing" ? "bell" : "whoosh");
    await fetch(`/api/orders/${o.id}`, { method: "PATCH" });
    if (o.status === "preparing") setTimeout(() => speak(`Order ${Number(tagOf(o)) || tagOf(o)}, ${o.customer.name}, is ready`), 900);
    load();
  };
  const active = orders.filter((o) => o.status !== "picked_up");

  return (
    <div className="p-4 sm:p-7">
      <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-widest text-forest"><span className="pulse-ring h-2 w-2 rounded-full bg-leaf" /> Kitchen display · live</p>
      <h1 className="text-3xl font-extrabold tracking-tight">{active.length} active order{active.length === 1 ? "" : "s"}</h1>

      {!active.length && (
        <div className="mt-16 flex flex-col items-center text-center text-ink/35">
          <ChefHat size={56} strokeWidth={1.5} className="float" />
          <p className="mt-4 font-bold">The kitchen is quiet. New orders will appear here.</p>
        </div>
      )}

      <div className="mt-6 grid gap-5 lg:grid-cols-3">
        {COLS.map(([status, label, bg]) => {
          const list = active.filter((o) => o.status === status).reverse();
          return (
            <div key={status} className="rounded-3xl bg-white/60 p-3">
              <p className={`mb-3 flex items-center justify-between rounded-full border-2 border-ink px-4 py-1.5 text-sm font-extrabold ${bg}`}>{label}<span className="rounded-full bg-white px-2 text-xs">{list.length}</span></p>
              <div className="space-y-3">
                {list.map((o) => (
                  <div key={o.id} className="pop nb bg-white p-4 !rounded-2xl">
                    <div className="flex items-center gap-3">
                      <span className="flex min-w-[64px] items-center justify-center rounded-2xl border-2 border-ink bg-ink px-3 py-1.5 text-2xl font-extrabold leading-none text-sun">#{tagOf(o)}</span>
                      <div className="min-w-0 flex-1 text-xs"><b className="block text-forest">{o.id}</b><span className="font-semibold capitalize text-ink/50">{o.fulfilment}</span></div>
                    </div>
                    <p className="mt-2 text-lg font-extrabold leading-tight">{o.customer.name}</p>
                    <ul className="my-3 space-y-1">{o.lines.map((l) => <li key={l.itemId} className="flex gap-2 text-sm font-semibold"><span className="font-extrabold text-tangerine">{l.qty}×</span>{l.name}</li>)}</ul>
                    {o.note && <p className="mb-3 rounded-xl bg-butter px-3 py-2 text-xs font-semibold">Note: {o.note}</p>}
                    <div className="flex gap-2">
                      <button data-sound="off" onClick={() => advance(o)} className="btn btn-green btn-sm flex-1">{NEXT[o.status]}</button>
                      {o.status === "ready" && <button data-sound="off" onClick={() => callOut(o)} className="btn btn-sun btn-sm" aria-label={`Call out order ${tagOf(o)}`}><Megaphone size={14} /> Call out</button>}
                    </div>
                  </div>
                ))}
                {!list.length && <p className="px-2 py-6 text-center text-xs font-semibold text-ink/35">Nothing here</p>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
