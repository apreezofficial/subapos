"use client";
import Link from "next/link";
import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Bike, Store, Smartphone, CreditCard, Gift, Ticket, Lock } from "lucide-react";
import type { MenuItem } from "@/lib/db";
import { ghs, useCart } from "@/lib/cart";
import { play } from "@/lib/sounds";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const POINTS = 240;
const POINT_VALUE = 0.1;

export default function Checkout({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const router = useRouter();
  const { cart, ready } = useCart(slug);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [fulfilment, setFulfilment] = useState<"pickup" | "delivery">("pickup");
  const [method, setMethod] = useState<"momo" | "card">("momo");
  const [note, setNote] = useState("");
  const [usePoints, setUsePoints] = useState(false);
  const [code, setCode] = useState("");
  const [reward, setReward] = useState<{ kind: string; value?: number; token?: string } | null>(null);
  const [table, setTable] = useState<{ table: string; token: string } | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch(`/api/store/${slug}`).then((r) => r.json()).then((d) => setMenu(d.menu ?? []));
    /* eslint-disable react-hooks/set-state-in-effect -- read saved reward and table after mount */
    try { setReward(JSON.parse(localStorage.getItem(`pastapos:reward:${slug}`) ?? "null")); } catch {}
    try { setTable(JSON.parse(sessionStorage.getItem(`pasta:table:${slug}`) ?? "null")); } catch {}
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [slug]);

  const lines = menu.filter((m) => cart[m.id]).map((m) => ({ ...m, qty: cart[m.id] }));
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const pts = usePoints ? Math.min(POINTS, Math.floor(subtotal / POINT_VALUE)) : 0;
  const codeDisc = code.toUpperCase() === "WELCOME" ? subtotal * 0.1 : 0;
  const rewardDisc = reward?.kind === "percent" ? (subtotal * (reward.value ?? 0)) / 100 : reward?.kind === "amount" ? reward.value ?? 0 : 0;
  const total = Math.max(0, subtotal - pts * POINT_VALUE - codeDisc - rewardDisc);

  async function pay() {
    setErr("");
    if (!name.trim() || !phone.trim()) { play("error"); return setErr("Enter your name and phone number so we can reach you about your order."); }
    setBusy(true);
    try {
      const body = {
        storeSlug: slug, customer: { name, phone }, email: email.trim() || undefined, fulfilment, note, code, pointsUsed: pts, rewardToken: reward?.token,
        table: table?.table, tableToken: table?.token, lines: lines.map((l) => ({ itemId: l.id, qty: l.qty })),
      };
      // The same cart + details always maps to the same checkout, so a double tap can't create two.
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(body)));
      const key = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
      const r = await fetch("/api/checkout-intents", { method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": key }, body: JSON.stringify(body) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error ?? "Something went wrong");
      const p = await fetch(`/api/checkout-intents/${d.intent.id}/payments`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ method }) });
      const pd = await p.json();
      // A repeated tap while a payment is already in progress just takes you back to that payment.
      if (!p.ok && p.status !== 409) throw new Error(pd.error ?? "Could not start the payment");
      play("whoosh");
      router.push(`/s/${slug}/pay/${d.intent.id}`);
    } catch (e) {
      play("error");
      setErr(e instanceof Error ? e.message : "Something went wrong");
      setBusy(false);
    }
  }

  if (ready && !lines.length && menu.length)
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-cream">
        <p className="text-xl font-semibold">Your cart is empty.</p>
        <Link href={`/s/${slug}`} className="inline-flex h-11 items-center justify-center rounded-md bg-forest px-5 text-sm font-medium text-white transition-colors hover:bg-forest-deep">Back to menu</Link>
      </div>
    );

  return (
    <div className="min-h-screen bg-cream px-4 py-8">
      <div className="mx-auto max-w-5xl">
        <Link href={`/s/${slug}`} className="inline-flex items-center gap-1.5 text-sm font-bold text-ink/75 hover:text-ink"><ArrowLeft size={16} /> Back to menu</Link>
        <h1 className="mb-1 mt-3 text-3xl font-semibold tracking-tight">Complete your order</h1>
        {table && <p className="mb-4 inline-block rounded-full bg-mint px-3 py-1 text-xs font-semibold text-forest">Ordering for Table {table.table}</p>}
        <div className="mt-3 grid gap-6 lg:grid-cols-[1fr_380px]">
          <div className="space-y-5">
            <section className="nb bg-white p-6">
              <h2 className="mb-4 font-semibold">1. Contact information</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input  placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} />
                <Input  placeholder="Phone / WhatsApp" value={phone} inputMode="tel" onChange={(e) => setPhone(e.target.value)} />
                <Input className="sm:col-span-2" type="email" placeholder="Email for your receipt (optional)" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
            </section>
            <section className="nb bg-white p-6">
              <h2 className="mb-4 font-semibold">2. How do you want your order?</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <Opt on={fulfilment === "pickup"} onClick={() => setFulfilment("pickup")} icon={Store} title="Pickup" sub="Collect at the branch" />
                <Opt on={fulfilment === "delivery"} onClick={() => setFulfilment("delivery")} icon={Bike} title="Delivery" sub="Brought to you" />
              </div>
            </section>
            <section className="nb bg-white p-6">
              <h2 className="mb-1 font-semibold">3. Pay now</h2>
              <p className="mb-4 flex items-center gap-1.5 text-xs font-semibold text-ink/70"><Lock size={12} /> Your order goes to the kitchen the moment payment is confirmed.</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Opt on={method === "momo"} onClick={() => setMethod("momo")} icon={Smartphone} title="Mobile money" sub="MTN, Telecel, AT" />
                <Opt on={method === "card"} onClick={() => setMethod("card")} icon={CreditCard} title="Card" sub="Secure hosted checkout" />
              </div>
            </section>
            <section className="nb bg-white p-6">
              <h2 className="mb-4 font-semibold">Special instructions <span className="font-medium text-ink/70">(optional)</span></h2>
              <textarea className="field" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="No pepper, extra napkins…" />
            </section>
          </div>

          <aside className="space-y-5 lg:sticky lg:top-6 lg:self-start">
            <section className="nb bg-white p-6">
              <h2 className="mb-4 flex items-center gap-2 font-semibold"><Gift size={18} /> Points &amp; discounts</h2>
              <div className="mb-3 flex items-center justify-between rounded-2xl border border-ink/15 bg-white px-4 py-2.5 text-sm font-semibold">
                <span>{POINTS} points available</span>
                <Button size="sm" data-sound="toggle" onClick={() => setUsePoints((u) => !u)} className="!px-3.5 bg-ink text-white hover:bg-ink/90">{usePoints ? "Remove" : "Use points"}</Button>
              </div>
              <div className="relative">
                <Ticket size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink/70" />
                <Input className="!pl-10" placeholder="Discount code (try WELCOME)" value={code} onChange={(e) => setCode(e.target.value)} />
              </div>
              {rewardDisc > 0 && <p className="pop mt-3 rounded-xl bg-mint px-3 py-2 text-xs font-semibold text-forest">Spin reward applied: {reward?.kind === "percent" ? `${reward.value}% off` : `GH₵${reward?.value} off`}</p>}
            </section>

            <section className="nb nb-shadow bg-white p-6">
              <h2 className="mb-4 font-semibold">Order summary</h2>
              <div className="space-y-2">
                {lines.map((l) => (
                  <div key={l.id} className="flex justify-between text-sm font-semibold"><span>{l.qty} × {l.name}</span><span>{ghs(l.price * l.qty)}</span></div>
                ))}
              </div>
              <hr className="my-4 border-dashed border-ink/25" />
              <Row l="Subtotal" v={ghs(subtotal)} />
              {pts > 0 && <Row l="Points" v={`− ${ghs(pts * POINT_VALUE)}`} green />}
              {codeDisc + rewardDisc > 0 && <Row l="Discount" v={`− ${ghs(codeDisc + rewardDisc)}`} green />}
              <div className="mt-3 flex justify-between text-xl font-semibold"><span>Total</span><span key={total} className="pop">{ghs(total)}</span></div>
              <p className="mt-1 text-[11px] font-medium text-ink/70">The final amount is confirmed by the server before you pay.</p>
              {err && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-600">{err}</p>}
              <Button data-sound="off" onClick={pay} disabled={busy} className="mt-5 w-full !py-4">{busy ? "Preparing payment…" : `Pay ${ghs(total)}`}</Button>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}

function Opt({ on, onClick, icon: Icon, title, sub }: { on: boolean; onClick: () => void; icon: typeof Store; title: string; sub?: string }) {
  return (
    <button onClick={onClick} className={`flex w-full items-center gap-3 rounded-xl border p-3.5 text-left transition ${on ? "border-forest bg-mint/40 ring-1 ring-forest" : "border-ink/15 bg-white hover:bg-ink/[.03]"}`}>
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${on ? "bg-forest text-white" : "bg-neutral-100"}`}><Icon size={18} /></span>
      <span><b className="block text-sm">{title}</b>{sub && <span className="text-xs font-medium text-ink/70">{sub}</span>}</span>
    </button>
  );
}

function Row({ l, v, green }: { l: string; v: string; green?: boolean }) {
  return (
    <div className={`flex justify-between py-0.5 text-sm font-semibold ${green ? "text-forest" : "text-ink/70"}`}>
      <span>{l}</span>
      <span>{v}</span>
    </div>
  );
}
