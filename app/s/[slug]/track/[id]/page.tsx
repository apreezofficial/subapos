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
    <div className="flex min-h-dvh items-center justify-center bg-cream p-4">
      <Card className="pop relative w-full max-w-md p-6 sm:p-8">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-forest">Order {order.id}</p>
          <span className="rounded-full bg-forest px-3 py-1 text-sm font-semibold text-white">#{order.tag}</span>
        </div>
        <h1 className="mt-1 text-2xl font-semibold leading-tight tracking-tight">{order.lines.map((l) => l.name).join(", ")}</h1>
        <p className="mt-1 text-xs font-semibold capitalize text-ink/70">{order.table ? `Table ${order.table}` : order.fulfilment} · paid by {order.payment}</p>

        <ol className="mt-7">
          {STEPS.map(([s, label, sub, Icon], i) => {
            const done = i < current || order.status === "picked_up";
            const active = i === current && order.status !== "picked_up";
            return (
              <li key={s} className="relative flex gap-4 pb-6 last:pb-0">
                {i < STEPS.length - 1 && <span className={`absolute left-[19px] top-10 h-[calc(100%-2.5rem)] w-0.5 transition-colors duration-700 ${i < current ? "bg-forest" : "bg-ink/10"}`} />}
                <span className={`relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full transition-all duration-500 ${done ? "bg-forest text-white" : active ? "bg-mint text-forest ring-4 ring-mint/70" : "bg-cream text-ink/30"}`}>
                  {done ? <Check size={18} strokeWidth={3} /> : <Icon size={18} />}
                </span>
                <div className={i > current ? "opacity-35" : ""}>
                  <p className="font-semibold">{label}</p>
                  <p className="text-sm font-medium text-ink/70">{sub}</p>
                </div>
              </li>
            );
          })}
        </ol>

        {order.collectionCode && order.status === "ready" && (
          <div className="pop mt-6 rounded-xl bg-mint p-4 text-center text-forest">
            <p className="flex items-center justify-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest"><KeyRound size={13} /> Your pickup code</p>
            <p className="mt-1 text-4xl font-semibold tracking-[0.3em]">{order.collectionCode}</p>
            <p className="text-xs font-semibold text-ink/75">Show this when you collect order #{order.tag}.</p>
          </div>
        )}

        <div className="mt-6 flex items-center justify-between rounded-xl bg-cream px-4 py-3">
          <span className="text-sm font-bold">Paid</span>
          <b className="text-lg">GH₵{order.total.toFixed(2)}</b>
        </div>
        <Link href={`/s/${slug}`} className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-md border border-ink/15 bg-white px-4 text-sm font-medium text-ink transition-colors hover:bg-ink/5">Back to menu</Link>
      </Card>
    </div>
  );
}
