"use client";
import Link from "next/link";
import { use, useEffect, useState } from "react";
import type { Order } from "@/lib/db";

const STEPS = [
  ["placed", "Placed"],
  ["preparing", "Preparing"],
  ["ready", "Ready"],
  ["picked_up", "Picked up"],
] as const;

export default function Track({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = use(params);
  const [order, setOrder] = useState<Order | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const r = await fetch(`/api/orders/${id}`);
      if (!alive) return;
      if (r.ok) setOrder((await r.json()).order);
      else setMissing(true);
    };
    load();
    const t = setInterval(load, 3000); // live status polling
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [id]);

  if (missing) return <p className="p-10 text-center">Order not found.</p>;
  if (!order) return <p className="p-10 text-center">Loading…</p>;
  const current = STEPS.findIndex(([s]) => s === order.status);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0f1410] p-4">
      <div className="w-full max-w-sm rounded-3xl bg-white p-6">
        <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-600">Order {order.id}</p>
        <h1 className="mt-1 text-2xl font-extrabold">{order.lines.map((l) => l.name).join(", ")}</h1>
        <p className="text-xs text-neutral-500 capitalize">{order.fulfilment} · {order.payment.replaceAll("_", " ")}</p>
        <ol className="mt-6 space-y-4">
          {STEPS.map(([s, label], i) => (
            <li key={s} className={`flex items-center gap-3 ${i <= current ? "font-semibold" : "text-neutral-300"}`}>
              <span className={`h-3 w-3 rounded-full ${i <= current ? "bg-emerald-500" : "bg-neutral-200"}`} />
              {label}
            </li>
          ))}
        </ol>
        <p className="mt-6 text-sm">Total: <b>GH₵{order.total.toFixed(2)}</b></p>
        <Link href={`/s/${slug}`} className="mt-4 block text-center text-sm text-emerald-600 underline">Back to menu</Link>
      </div>
    </div>
  );
}
