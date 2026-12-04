"use client";
import { useEffect, useState } from "react";
import type { Order } from "@/lib/db";

const SLUG = "a-plus-restaurant";
const NEXT: Record<string, string> = { placed: "Start preparing", preparing: "Mark ready", ready: "Mark picked up" };

export default function Kitchen() {
  const [orders, setOrders] = useState<Order[]>([]);
  const load = () => fetch(`/api/orders?store=${SLUG}`).then((r) => r.json()).then((d) => setOrders(d.orders));
  useEffect(() => {
    load();
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, []);
  const advance = async (id: string) => { await fetch(`/api/orders/${id}`, { method: "PATCH" }); load(); };
  const active = orders.filter((o) => o.status !== "picked_up");

  return (
    <div className="min-h-screen bg-[#0f1410] p-6 text-white">
      <h1 className="mb-1 text-2xl font-bold">Kitchen</h1>
      <p className="mb-6 text-sm text-white/60">{active.length} active order{active.length === 1 ? "" : "s"} · refreshes automatically</p>
      {!active.length && <p className="text-white/50">No active orders. Place one from the storefront.</p>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {active.map((o) => (
          <div key={o.id} className="rounded-2xl bg-white p-4 text-black">
            <div className="flex justify-between text-xs"><b className="text-emerald-600">{o.id}</b><span className="capitalize">{o.status}</span></div>
            <p className="mt-1 font-semibold">{o.customer.name} · <span className="capitalize">{o.fulfilment}</span></p>
            <ul className="my-2 text-sm">{o.lines.map((l) => <li key={l.itemId}>{l.qty} × {l.name}</li>)}</ul>
            {o.note && <p className="mb-2 rounded bg-amber-50 p-2 text-xs">📝 {o.note}</p>}
            <button onClick={() => advance(o.id)} className="w-full rounded-full bg-emerald-600 py-2 text-sm font-bold text-white">{NEXT[o.status]}</button>
          </div>
        ))}
      </div>
    </div>
  );
}
