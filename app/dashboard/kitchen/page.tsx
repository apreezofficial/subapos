"use client";
import { useEffect, useRef, useState } from "react";
import { ChefHat } from "lucide-react";
import type { Order } from "@/lib/db";
import { play } from "@/lib/sounds";

const SLUG = "a-plus-restaurant";
const NEXT: Record<string, string> = { placed: "Start preparing", preparing: "Mark ready", ready: "Mark picked up" };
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
  const advance = async (id: string, status: string) => {
    play(status === "preparing" ? "bell" : "whoosh");
    await fetch(`/api/orders/${id}`, { method: "PATCH" });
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
                    <div className="flex items-center justify-between text-xs"><b className="text-forest">{o.id}</b><span className="font-semibold capitalize text-ink/50">{o.fulfilment}</span></div>
                    <p className="mt-1 text-lg font-extrabold leading-tight">{o.customer.name}</p>
                    <ul className="my-3 space-y-1">{o.lines.map((l) => <li key={l.itemId} className="flex gap-2 text-sm font-semibold"><span className="font-extrabold text-tangerine">{l.qty}×</span>{l.name}</li>)}</ul>
                    {o.note && <p className="mb-3 rounded-xl bg-butter px-3 py-2 text-xs font-semibold">Note: {o.note}</p>}
                    <button data-sound="off" onClick={() => advance(o.id, o.status)} className="btn btn-green btn-sm w-full">{NEXT[o.status]}</button>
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
