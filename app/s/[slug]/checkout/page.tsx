"use client";
import Link from "next/link";
import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { MenuItem } from "@/lib/db";
import { ghs, useCart } from "@/lib/cart";

const POINTS = 240;
const POINT_VALUE = 0.1;

export default function Checkout({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const router = useRouter();
  const { cart, clear, ready } = useCart(slug);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [fulfilment, setFulfilment] = useState<"pickup" | "delivery">("pickup");
  const [payment, setPayment] = useState("pay_at_pickup");
  const [note, setNote] = useState("");
  const [usePoints, setUsePoints] = useState(false);
  const [code, setCode] = useState("");
  const [reward, setReward] = useState<{ kind: string; value?: number } | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch(`/api/store/${slug}`).then((r) => r.json()).then((d) => setMenu(d.menu ?? []));
    /* eslint-disable react-hooks/set-state-in-effect -- read saved spin reward after mount */
    try {
      setReward(JSON.parse(localStorage.getItem(`subapos:reward:${slug}`) ?? "null"));
    } catch {}
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [slug]);

  const lines = menu.filter((m) => cart[m.id]).map((m) => ({ ...m, qty: cart[m.id] }));
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const pts = usePoints ? Math.min(POINTS, Math.floor(subtotal / POINT_VALUE)) : 0;
  const codeDisc = code.toUpperCase() === "WELCOME" ? subtotal * 0.1 : 0;
  const rewardDisc = reward?.kind === "percent" ? (subtotal * (reward.value ?? 0)) / 100 : reward?.kind === "amount" ? reward.value ?? 0 : 0;
  const total = Math.max(0, subtotal - pts * POINT_VALUE - codeDisc - rewardDisc);

  async function place() {
    setErr("");
    setBusy(true);
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        storeSlug: slug,
        customer: { name, phone },
        fulfilment,
        payment,
        note,
        code,
        pointsUsed: pts,
        rewardAmount: rewardDisc,
        lines: lines.map((l) => ({ itemId: l.id, qty: l.qty })),
      }),
    });
    const d = await res.json();
    setBusy(false);
    if (!res.ok) return setErr(d.error ?? "Something went wrong");
    clear();
    localStorage.removeItem(`subapos:reward:${slug}`);
    router.push(`/s/${slug}/track/${d.order.id}`);
  }

  const card = "rounded-2xl bg-white p-5 shadow-sm ring-1 ring-black/5";
  const input = "w-full rounded-xl border px-3 py-2 text-sm";

  if (ready && !lines.length && menu.length)
    return (
      <div className="p-10 text-center">
        <p>Your cart is empty.</p>
        <Link href={`/s/${slug}`} className="text-emerald-600 underline">Back to menu</Link>
      </div>
    );

  return (
    <div className="min-h-screen bg-[#f6faf7] px-4 py-8">
      <div className="mx-auto grid max-w-4xl gap-5 md:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <Link href={`/s/${slug}`} className="text-sm text-neutral-500">← Back to menu</Link>
          <h1 className="text-2xl font-bold">Complete your order</h1>

          <section className={card}>
            <h2 className="mb-3 font-semibold">Contact information</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input className={input} placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} />
              <input className={input} placeholder="Phone / WhatsApp" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
          </section>

          <section className={card}>
            <h2 className="mb-3 font-semibold">How would you like to receive your order?</h2>
            <div className="grid grid-cols-2 gap-3">
              {(["pickup", "delivery"] as const).map((f) => (
                <button key={f} onClick={() => setFulfilment(f)} className={`rounded-xl border-2 p-3 text-left text-sm ${fulfilment === f ? "border-emerald-500 bg-emerald-50" : ""}`}>
                  <b className="capitalize">{f}</b>
                  <p className="text-xs text-neutral-500">{f === "pickup" ? "Collect at the branch" : "Delivered to you"}</p>
                </button>
              ))}
            </div>
          </section>

          <section className={card}>
            <h2 className="mb-3 font-semibold">Payment method</h2>
            {[["pay_at_pickup", "Pay at pickup"], ["momo", "Mobile money"], ["card", "Card"]].map(([v, l]) => (
              <label key={v} className={`mb-2 flex items-center gap-2 rounded-xl border-2 p-3 text-sm ${payment === v ? "border-emerald-500 bg-emerald-50" : ""}`}>
                <input type="radio" checked={payment === v} onChange={() => setPayment(v)} /> {l}
              </label>
            ))}
          </section>

          <section className={card}>
            <h2 className="mb-3 font-semibold">Special instructions (optional)</h2>
            <textarea className={input} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          </section>
        </div>

        <aside className="space-y-5 md:pt-9">
          <section className={card}>
            <h2 className="mb-3 font-semibold">Points &amp; discounts</h2>
            <div className="mb-3 flex items-center justify-between rounded-xl border px-3 py-2 text-sm">
              <span>{POINTS} points available</span>
              <button onClick={() => setUsePoints((u) => !u)} className="rounded-full bg-black px-3 py-1 text-xs font-bold text-white">
                {usePoints ? "Remove" : "Use points"}
              </button>
            </div>
            <input className={input} placeholder="Discount code (try WELCOME)" value={code} onChange={(e) => setCode(e.target.value)} />
            {reward && rewardDisc > 0 && <p className="mt-2 text-xs text-amber-600">🎡 Spin reward applied: {reward.kind === "percent" ? `${reward.value}% off` : `GH₵${reward.value} off`}</p>}
          </section>

          <section className={card}>
            <h2 className="mb-3 font-semibold">Order summary</h2>
            {lines.map((l) => (
              <div key={l.id} className="flex justify-between py-1 text-sm">
                <span>{l.qty} × {l.name}</span>
                <span>{ghs(l.price * l.qty)}</span>
              </div>
            ))}
            <hr className="my-3" />
            <Row l="Subtotal" v={ghs(subtotal)} />
            {pts > 0 && <Row l="Points" v={`− ${ghs(pts * POINT_VALUE)}`} green />}
            {codeDisc + rewardDisc > 0 && <Row l="Discount" v={`− ${ghs(codeDisc + rewardDisc)}`} green />}
            <div className="mt-2 flex justify-between text-lg font-bold"><span>Total</span><span>{ghs(total)}</span></div>
            {err && <p className="mt-2 text-sm text-red-600">{err}</p>}
            <button onClick={place} disabled={busy} className="mt-4 w-full rounded-full bg-emerald-600 py-3 font-bold text-white disabled:opacity-60">
              {busy ? "Placing…" : `Place order · ${ghs(total)}`}
            </button>
          </section>
        </aside>
      </div>
    </div>
  );
}

function Row({ l, v, green }: { l: string; v: string; green?: boolean }) {
  return (
    <div className={`flex justify-between py-0.5 text-sm ${green ? "text-emerald-600" : ""}`}>
      <span>{l}</span>
      <span>{v}</span>
    </div>
  );
}
