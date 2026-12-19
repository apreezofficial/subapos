"use client";
import Link from "next/link";
import { use, useEffect, useRef, useState } from "react";
import { Check, ClipboardList, CookingPot, BellRing, PackageCheck, KeyRound } from "lucide-react";
import { play } from "@/lib/sounds";
import { Card } from "@/components/ui/card";

type Tracked = {
  id: string; tag: string; status: "placed" | "preparing" | "ready" | "picked_up"; fulfilment: string; payment: string;
  paymentStatus: string; total: number; table?: string; lines: { name: string; qty: number }[]; collectionCode?: string;
};

const STEPS = [
  ["placed", "Paid and placed", "Payment confirmed. The kitchen has your order", ClipboardList],
  ["preparing", "Preparing", "The kitchen is on it", CookingPot],
  ["ready", "Ready", "Your order is ready", BellRing],
  ["picked_up", "Collected", "Enjoy your meal!", PackageCheck],
] as const;

/** `id` is the private checkout id (not the order number), so nobody can look up someone else's order. */
export default function Track({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = use(params);
  const [order, setOrder] = useState<Tracked | null>(null);
  const [missing, setMissing] = useState(false);
  const prev = useRef<string | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const r = await fetch(`/api/track/${id}`);
      if (!alive) return;
      if (!r.ok) return setMissing(true);
      const o: Tracked = (await r.json()).order;
      if (prev.current && prev.current !== o.status) play(o.status === "ready" ? "bell" : o.status === "picked_up" ? "delivery" : "pop");
      prev.current = o.status;
      setOrder(o);
    };
    load();
    const t = setInterval(load, 3000);
    return () => { alive = false; clearInterval(t); };
  }, [id]);

  if (missing) return <p className="p-10 text-center font-bold">Order not found.</p>;
  if (!order) return <p className="p-10 text-center font-bold">Loading…</p>;
  const current = STEPS.findIndex(([s]) => s === order.status);

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-night p-4">
      <div className="drift absolute -left-20 top-10 h-72 w-72 rounded-full bg-tangerine" />
      <div className="drift absolute -right-16 bottom-10 h-60 w-60 rounded-full bg-forest/10" style={{ animationDelay: "-4s" }} />
      <Card className="pop relative w-full max-w-md p-7 shadow-[8px_8px_0_#ffc501] p-4">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-extrabold uppercase tracking-widest text-forest">Order {order.id}</p>
          <span className="rounded-full border-2 border-ink bg-ink px-3 py-1 text-sm font-extrabold text-sun">#{order.tag}</span>
        </div>
        <h1 className="mt-1 text-2xl font-extrabold leading-tight tracking-tight">{order.lines.map((l) => l.name).join(", ")}</h1>
        <p className="mt-1 text-xs font-semibold capitalize text-ink/70">{order.table ? `Table ${order.table}` : order.fulfilment} · paid by {order.payment}</p>

        <ol className="mt-7">
          {STEPS.map(([s, label, sub, Icon], i) => {
            const done = i < current || order.status === "picked_up";
            const active = i === current && order.status !== "picked_up";
            return (
              <li key={s} className="relative flex gap-4 pb-6 last:pb-0">
                {i < STEPS.length - 1 && <span className={`absolute left-[19px] top-10 h-[calc(100%-2.5rem)] w-0.5 transition-colors duration-700 ${i < current ? "bg-leaf" : "bg-ink/10"}`} />}
                <span className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-ink transition-all duration-500 ${done ? "bg-leaf" : active ? "pulse-ring bg-sun" : "bg-white text-ink/30"}`}>
                  {done ? <Check size={18} strokeWidth={3} /> : <Icon size={18} />}
                </span>
                <div className={i > current ? "opacity-35" : ""}>
                  <p className="font-extrabold">{label}</p>
                  <p className="text-sm font-medium text-ink/70">{sub}</p>
                </div>
              </li>
            );
          })}
        </ol>

        {order.collectionCode && order.status === "ready" && (
          <div className="pop mt-6 rounded-2xl border-2 border-ink bg-sun p-4 text-center">
            <p className="flex items-center justify-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest"><KeyRound size={13} /> Your collection code</p>
            <p className="mt-1 text-4xl font-extrabold tracking-[0.3em]">{order.collectionCode}</p>
            <p className="text-xs font-semibold text-ink/75">Show this when you collect order #{order.tag}.</p>
          </div>
        )}

        <div className="mt-6 flex items-center justify-between rounded-2xl bg-butter px-4 py-3">
          <span className="text-sm font-bold">Paid</span>
          <b className="text-lg">GH₵{order.total.toFixed(2)}</b>
        </div>
        <Link href={`/s/${slug}`} className="btn btn-white mt-4 w-full">Back to menu</Link>
      </Card>
    </div>
  );
}
