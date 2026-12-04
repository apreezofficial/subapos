"use client";
import { useEffect, useState } from "react";
import { ChefHat } from "lucide-react";
import type { Order } from "@/lib/db";

const SLUG = "a-plus-restaurant";
const NEXT: Record<string, string> = { placed: "Start preparing", preparing: "Mark ready", ready: "Mark picked up" };
const TONE: Record<string, string> = { placed: "bg-sun text-ink", preparing: "bg-tangerine text-ink", ready: "bg-leaf text-ink" };

export default function Kitchen() {
  const [orders, setOrders] = useState<Order[]>([]);
  const load = () => fetch(`/api/orders?store=${SLUG}`).then((r) => r.json()).then((d) => setOrders(d.orders));
  useEffect(() => {
    load();
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, []);
  const advance = async (id: string) => { await fetch(`/api/orders/${id}`, { method: "PATCH" }); load(); };
  const active = orders.filter((o) => o.status !== "picked_up").reverse();

  return (
    <div className="p-5 sm:p-8">
      <p className="text-xs font-extrabold uppercase tracking-widest text-sun">Kitchen display</p>
      <h1 className="text-3xl font-extrabold tracking-tight">{active.length} active order{active.length === 1 ? "" : "s"}</h1>
      <p className="mt-1 text-sm font-medium text-white/50">Updates automatically every few seconds.</p>

      {!active.length && (
        <div className="mt-16 flex flex-col items-center text-center text-white/40">
          <ChefHat size={56} strokeWidth={1.5} className="float" />
          <p className="mt-4 font-bold">Kitchen is quiet. New orders will appear here.</p>
        </div>
      )}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {active.map((o) => (
          <div key={o.id} className="pop overflow-hidden rounded-3xl border border-white/10 bg-night-2">
            <div className="flex items-center justify-between px-5 pt-5">
              <b className="text-sm text-white/60">{o.id}</b>
              <span className={`rounded-full px-3 py-1 text-xs font-extrabold capitalize ${TONE[o.status]}`}>{o.status}</span>
            </div>
            <div className="px-5 pb-5 pt-2">
              <p className="text-lg font-extrabold">{o.customer.name}</p>
              <p className="text-xs font-semibold capitalize text-white/45">{o.fulfilment}</p>
              <ul className="my-4 space-y-1.5">
                {o.lines.map((l) => (
                  <li key={l.itemId} className="flex gap-2 text-sm font-semibold"><span className="font-extrabold text-sun">{l.qty}×</span>{l.name}</li>
                ))}
              </ul>
              {o.note && <p className="mb-4 rounded-xl bg-sun/10 px-3 py-2 text-xs font-semibold text-sun">Note: {o.note}</p>}
              <button onClick={() => advance(o.id)} className="btn btn-sun w-full">{NEXT[o.status]}</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
