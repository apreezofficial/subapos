"use client";
import Link from "next/link";
import { use, useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, Clock, CreditCard, FlaskConical, Loader2, ShieldCheck, Smartphone, XCircle } from "lucide-react";
import { play } from "@/lib/sounds";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type State = {
  intent: { id: string; status: "awaiting_payment" | "pending" | "paid" | "failed" | "expired" | "quarantined"; totalMinor: number; expiresAt: number; orderId?: string };
  attempt: { status: string; method: string; provider?: string; checkoutUrl?: string } | null;
  txnId?: string;
};
const ghs = (m: number) => `GH₵${(m / 100).toFixed(2)}`;

export default function Pay({ params }: { params: Promise<{ slug: string; intent: string }> }) {
  const { slug, intent: intentId } = use(params);
  const router = useRouter();
  const [s, setS] = useState<State | null>(null);
  const [missing, setMissing] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState(0);
  const done = useRef(false);
  const sent = useRef(false);
  // Paystack appends ?reference= when it sends the customer back. Then we confirm instead of redirecting again.
  const [returned, setReturned] = useState(false);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read the URL once on the client
    setReturned(q.has("reference") || q.has("trxref"));
  }, []);

  const load = useCallback(async () => {
    const r = await fetch(`/api/checkout-intents/${intentId}`);
    if (!r.ok) return setMissing(true);
    setS(await r.json());
  }, [intentId]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const t = setInterval(load, 2000);
    return () => { clearTimeout(first); clearInterval(t); };
  }, [load]);

  useEffect(() => {
    if (!s) return;
    const tick = () => setLeft(Math.max(0, Math.floor((s.intent.expiresAt - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [s]);

  // First visit with an open Paystack payment: send the customer to the hosted checkout (mobile money or card).
  useEffect(() => {
    if (s?.intent.status === "pending" && s.attempt?.provider === "paystack" && s.attempt.checkoutUrl && !returned && !sent.current) {
      sent.current = true;
      window.location.assign(s.attempt.checkoutUrl);
    }
  }, [s, returned]);

  // Verified payment: clear the cart and go to live tracking.
  useEffect(() => {
    if (s?.intent.status === "paid" && !done.current) {
      done.current = true;
      play("success");
      localStorage.removeItem(`pastapos:cart:${slug}`);
      localStorage.removeItem(`pastapos:reward:${slug}`);
      setTimeout(() => router.push(`/s/${slug}/track/${intentId}`), 1600);
    }
  }, [s, slug, intentId, router]);

  async function start(method: "momo" | "card") {
    setBusy(true); setNote("");
    const r = await fetch(`/api/checkout-intents/${intentId}/payments`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ method }) });
    const d = await r.json();
    if (!r.ok) { play("error"); setNote(d.error ?? "Could not start the payment"); setBusy(false); return; }
    if (d.attempt?.checkoutUrl) { sent.current = true; window.location.assign(d.attempt.checkoutUrl); return; }
    setBusy(false); load();
  }

  async function sandbox(action: string) {
    if (!s?.txnId) return;
    setBusy(true);
    const r = await fetch(`/api/sandbox/gateway/${s.txnId}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) });
    const d = await r.json();
    const outcomes = (d.results ?? []).map((x: { outcome?: string; duplicate?: boolean; error?: string }) => x.error ?? (x.duplicate ? "duplicate ignored" : x.outcome)).join(", ");
    setNote(`Webhook result: ${outcomes}`);
    setBusy(false); load();
  }

  if (missing) return <div className="flex min-h-screen items-center justify-center bg-cream font-bold">Checkout not found. <Link className="ml-2 underline" href={`/s/${slug}`}>Back to menu</Link></div>;
  if (!s) return <div className="flex min-h-screen items-center justify-center bg-cream font-bold">Loading…</div>;

  const st = s.intent.status;
  const failed = st === "awaiting_payment" && s.attempt?.status === "failed";
  const mm = String(Math.floor(left / 60)).padStart(2, "0"), ss = String(left % 60).padStart(2, "0");
  const Method = s.attempt?.method === "card" ? CreditCard : Smartphone;

  return (
    <div className="flex min-h-dvh items-center justify-center bg-cream p-4">
      <Card className="pop relative w-full max-w-md p-6 sm:p-8">
        <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-forest"><ShieldCheck size={13} /> Secure payment</p>
        <p className="mt-1 text-4xl font-semibold tracking-tight">{ghs(s.intent.totalMinor)}</p>

        {st === "paid" && (
          <div className="mt-6 text-center">
            <span className="pop mx-auto flex size-16 items-center justify-center rounded-full bg-mint text-forest"><Check size={30} strokeWidth={3} /></span>
            <h1 className="mt-4 text-2xl font-semibold">Payment confirmed</h1>
            <p className="mt-1 text-sm font-medium text-ink/75">Your order is with the kitchen. Taking you to live tracking…</p>
          </div>
        )}

        {st === "pending" && (
          <div className="mt-6 text-center">
            <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-mint text-forest"><Method size={26} /></span>
            <h1 className="mt-4 text-xl font-semibold"><Loader2 size={18} className="mr-1.5 inline animate-spin" />{returned ? "Confirming your payment" : "Waiting for payment"}</h1>
            <p className="mt-1 text-sm font-medium text-ink/75">{returned ? "Checking with Paystack. This usually takes a few seconds." : s.attempt?.provider === "paystack" ? "Finish paying on the Paystack page. You will come back here automatically." : s.attempt?.method === "card" ? "Complete the card payment in the secure window." : "Approve the payment prompt on your phone."} We update this page automatically.</p>
            {s.attempt?.provider === "paystack" && s.attempt.checkoutUrl && <a href={s.attempt.checkoutUrl} className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-md bg-forest px-4 text-sm font-medium text-white transition-colors hover:bg-forest-deep">{returned ? "Not finished? Continue on Paystack" : "Continue to Paystack"}</a>}
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-butter px-3 py-1 text-xs font-semibold"><Clock size={12} /> Expires in {mm}:{ss}</p>
          </div>
        )}

        {(st === "awaiting_payment") && (
          <div className="mt-6">
            {failed && <p className="mb-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-bold"><XCircle size={16} /> That payment didn&apos;t go through. You were not charged for this order. Try again.</p>}
            <p className="mb-3 text-sm font-bold">{failed ? "Choose how to retry" : "Choose how to pay"}</p>
            <div className="grid gap-2">
              <Button disabled={busy} onClick={() => start("momo")}><Smartphone size={16} /> Mobile money</Button>
              <Button variant="outline" disabled={busy} onClick={() => start("card")}><CreditCard size={16} /> Card</Button>
            </div>
            <p className="mt-3 text-center text-xs font-bold text-ink/70">Expires in {mm}:{ss}</p>
          </div>
        )}

        {st === "expired" && (
          <div className="mt-6 text-center">
            <Clock size={34} className="mx-auto text-ink/70" />
            <h1 className="mt-3 text-xl font-semibold">This checkout expired</h1>
            <p className="mt-1 text-sm font-medium text-ink/75">Nothing was charged. Go back to your cart to start again.</p>
            <Link href={`/s/${slug}/checkout`} className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-md bg-forest px-4 text-sm font-medium text-white transition-colors hover:bg-forest-deep">Back to checkout</Link>
          </div>
        )}

        {st === "quarantined" && (
          <div className="mt-6 text-center">
            <AlertTriangle size={34} className="mx-auto text-tangerine" />
            <h1 className="mt-3 text-xl font-semibold">Payment under review</h1>
            <p className="mt-1 text-sm font-medium text-ink/75">We couldn&apos;t confirm this payment automatically, so your order has not been sent to the kitchen. If it can&apos;t be released it will be refunded to the original payment method.</p>
            <Link href={`/s/${slug}`} className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-md border border-ink/15 bg-white px-4 text-sm font-medium text-ink transition-colors hover:bg-ink/5">Back to menu</Link>
          </div>
        )}

        {note && <p className="mt-4 rounded-xl bg-cream px-3 py-2 text-xs font-bold">{note}</p>}

        {st === "pending" && s.txnId && (
          <div className="mt-6 rounded-xl border border-dashed border-ink/25 bg-cream p-4">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-ink/75"><FlaskConical size={13} /> Sandbox gateway · no real money</p>
            <p className="mt-1 text-xs font-medium text-ink/70">Play the payment provider to see how the server verifies each case.</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {[["approve", "Approve"], ["decline", "Decline"], ["approve_wrong_amount", "Wrong amount"], ["replay", "Duplicate webhooks"], ["forged", "Forged webhook"], ["approve_late", "Approve after expiry"]].map(([a, l]) => (
                <Button variant="outline" size="sm" key={a} disabled={busy} onClick={() => sandbox(a)} className="!px-2 !text-[11px]">{l}</Button>
              ))}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
