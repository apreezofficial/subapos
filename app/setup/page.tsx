"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Coffee, ShoppingBag, UtensilsCrossed, Upload } from "lucide-react";
import Logo from "@/components/Logo";
import { play } from "@/lib/sounds";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";

const STORE = "a-plus-restaurant"; // demo tenant until auth + multi-tenancy land
const TYPES = [
  { id: "restaurant", label: "Restaurant", sub: "Dine-in, takeaway & delivery", icon: UtensilsCrossed, bg: "bg-lilac" },
  { id: "cafe", label: "Cafe & bakery", sub: "Quick service & pastries", icon: Coffee, bg: "bg-butter" },
  { id: "retail", label: "Shop / retail", sub: "Products, stock & barcodes", icon: ShoppingBag, bg: "bg-sky" },
] as const;
const COLORS = ["#0c513f", "#ff884d", "#8c77ec", "#e11d8f", "#0ea5e9", "#0b130f"];
const STEPS = ["Business type", "Your details", "Branding", "Menu", "All set"];
const SIDE = [
  ["What are you running?", "Pick the closest match. You can change it later."],
  ["Tell us about your place.", "This shows on your storefront, receipts and QR codes."],
  ["Make it yours.", "A logo and a colour is all it takes to look the part."],
  ["Start with a menu.", "Use our sample menu to explore, or add your own dishes later."],
  ["Your storefront is ready.", "Share it, print the QR code and start taking orders."],
];

export default function Setup() {
  const [step, setStep] = useState(0);
  const [type, setType] = useState<string>("restaurant");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [color, setColor] = useState(COLORS[0]);
  const [logo, setLogo] = useState("");
  const [sample, setSample] = useState(true);
  const [busy, setBusy] = useState(false);
  // On the Laravel backend, setup creates a real owner account and business. In demo mode it edits the demo store.
  const [laravel, setLaravel] = useState(false);
  const [owner, setOwner] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pin, setPin] = useState("");
  const [slug, setSlug] = useState(STORE);
  const [err, setErr] = useState("");
  useEffect(() => { fetch("/api/config").then((r) => r.json()).then((c) => setLaravel(!!c.laravel)).catch(() => {}); }, []);

  const accountOk = !laravel || (owner.trim().length > 1 && /^\S+@\S+\.\S+$/.test(email) && password.length >= 8 && /^\d{4,8}$/.test(pin));
  const canNext = step === 1 ? name.trim().length > 1 && phone.trim().length > 5 && accountOk : true;

  const upload = (f?: File) => {
    if (!f) return;
    const r = new FileReader();
    r.onload = () => setLogo(String(r.result));
    r.readAsDataURL(f);
  };

  async function finish() {
    setBusy(true);
    setErr("");
    let target = STORE;
    if (laravel) {
      const r = await fetch("/api/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: owner, email, password, businessName: name, businessType: type, phone, city, pin, sampleMenu: sample }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { play("error"); setErr(d.error ?? "Could not create your account."); setBusy(false); setStep(1); return; }
      target = d.business.slug;
      setSlug(target);
    }
    await fetch(`/api/store/${target}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name || "My Restaurant", primaryColor: color, logo, type }),
    });
    setBusy(false);
    play("success");
    setStep(4);
  }
  const next = () => (step === 3 ? finish() : setStep((s) => s + 1));

  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      {/* Left: story panel */}
      <aside className="relative hidden overflow-hidden bg-forest p-10 text-white lg:flex lg:flex-col">
        <div className="drift absolute -left-16 top-1/3 h-64 w-64 rounded-full bg-tangerine" />
        <div className="drift absolute -right-10 bottom-20 h-52 w-52 rounded-full bg-forest/10" style={{ animationDelay: "-3s" }} />
        <div className="drift absolute right-16 top-16 h-16 w-16 rounded-3xl bg-sky" style={{ animationDelay: "-5s" }} />
        <Link href="/" className="relative"><Logo dark /></Link>
        <div className="relative mt-auto">
          <p className="text-xs font-extrabold uppercase tracking-widest text-forest">Step {step + 1} of 5</p>
          <h2 key={step} className="rise mt-3 max-w-md text-5xl font-extrabold leading-[1.05] tracking-tight">{SIDE[step][0]}</h2>
          <p key={step + "p"} className="rise mt-4 max-w-sm text-lg font-medium text-white/70" style={{ animationDelay: ".08s" }}>{SIDE[step][1]}</p>
        </div>
      </aside>

      {/* Right: form */}
      <main className="flex flex-col bg-cream px-5 py-6 sm:px-12">
        <div className="flex items-center justify-between lg:justify-end">
          <Link href="/" className="lg:hidden"><Logo size={34} /></Link>
          <Link href="/" className="text-sm font-bold text-ink/70 hover:text-ink">Exit setup</Link>
        </div>

        {/* progress */}
        <div className="mt-6 flex gap-2">
          {STEPS.map((s, i) => (
            <div key={s} className="h-2 flex-1 overflow-hidden rounded-full bg-ink/10">
              <div className="h-full rounded-full bg-forest transition-all duration-700 ease-out" style={{ width: i <= step ? "100%" : "0%" }} />
            </div>
          ))}
        </div>

        <div className="flex flex-1 items-center">
          <div key={step} className="slide-in mx-auto w-full max-w-lg py-8">
            {step === 0 && (
              <div className="space-y-4">
                <h1 className="text-3xl font-extrabold tracking-tight">What type of business?</h1>
                {TYPES.map((t) => (
                  <button key={t.id} onClick={() => setType(t.id)} className={`nb flex w-full items-center gap-4 p-5 text-left transition hover:-translate-y-0.5 ${type === t.id ? `${t.bg} shadow-[5px_5px_0_#0b130f]` : "bg-white"}`}>
                    <span className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-ink bg-white"><t.icon size={26} /></span>
                    <span className="flex-1"><b className="block text-lg">{t.label}</b><span className="text-sm font-medium text-ink/75">{t.sub}</span></span>
                    {type === t.id && <span className="pop flex h-7 w-7 items-center justify-center rounded-full bg-forest text-white"><Check size={16} strokeWidth={3} /></span>}
                  </button>
                ))}
              </div>
            )}

            {step === 1 && (
              <div className="space-y-4">
                <h1 className="text-3xl font-extrabold tracking-tight">Business details</h1>
                <label className="block text-sm font-bold">Business name<Input className="mt-1.5" value={name} onChange={(e) => setName(e.target.value)} placeholder="A Plus Restaurant" /></label>
                <label className="block text-sm font-bold">Phone / WhatsApp<Input className="mt-1.5" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="054 551 4179" /></label>
                <label className="block text-sm font-bold">City<Input className="mt-1.5" value={city} onChange={(e) => setCity(e.target.value)} placeholder="Accra" /></label>
                {laravel && (
                  <div className="space-y-4 border-t-2 border-dashed border-ink/20 pt-4">
                    <h2 className="text-lg font-extrabold">Your account</h2>
                    {err && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-600">{err}</p>}
                    <label className="block text-sm font-bold">Your name<Input className="mt-1.5" value={owner} onChange={(e) => setOwner(e.target.value)} autoComplete="name" /></label>
                    <label className="block text-sm font-bold">Email<Input className="mt-1.5" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
                    <label className="block text-sm font-bold">Password <span className="font-medium text-ink/70">(8 or more characters)</span><Input className="mt-1.5" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" /></label>
                    <label className="block text-sm font-bold">Manager PIN <span className="font-medium text-ink/70">(4 to 8 digits)</span><Input className="mt-1.5" inputMode="numeric" type="password" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 8))} autoComplete="off" />
                      <span className="mt-1 block text-xs font-medium text-ink/70">Approves big discounts, refunds and closing a shift on a cashier&apos;s device.</span></label>
                  </div>
                )}
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                <h1 className="text-3xl font-extrabold tracking-tight">Brand your store</h1>
                <div>
                  <p className="mb-2 text-sm font-bold">Logo</p>
                  <label className="nb flex cursor-pointer items-center gap-4 border-dashed bg-white p-4 transition hover:bg-butter">
                    <span className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border-2 border-ink text-2xl font-extrabold text-white" style={{ background: color }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {logo ? <img src={logo} alt="" className="h-full w-full object-cover" /> : (name[0]?.toUpperCase() ?? "S")}
                    </span>
                    <span className="flex items-center gap-2 text-sm font-bold"><Upload size={16} /> Upload a logo</span>
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
                  </label>
                </div>
                <div>
                  <p className="mb-2 text-sm font-bold">Primary colour</p>
                  <div className="flex gap-3">
                    {COLORS.map((c) => (
                      <button key={c} onClick={() => setColor(c)} aria-label={c} className={`h-11 w-11 rounded-2xl border-2 border-ink transition hover:scale-110 ${color === c ? "scale-110 ring-4 ring-sun" : ""}`} style={{ background: c }} />
                    ))}
                  </div>
                </div>
                <Card className="p-4">
                  <p className="mb-2 text-[10px] font-extrabold uppercase tracking-widest text-ink/70">Preview</p>
                  <div className="flex items-center gap-3">
                    <span className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-xl border-2 border-ink font-extrabold text-white" style={{ background: color }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {logo ? <img src={logo} alt="" className="h-full w-full object-cover" /> : (name[0]?.toUpperCase() ?? "S")}
                    </span>
                    <div className="flex-1"><b>{name || "Your business"}</b><p className="text-xs font-medium text-ink/70">{city || "Your city"}</p></div>
                    <span className="rounded-full px-4 py-2 text-xs font-bold text-white" style={{ background: color }}>+ Add</span>
                  </div>
                </Card>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <h1 className="text-3xl font-extrabold tracking-tight">How do you want to start?</h1>
                {[
                  [true, "Use the sample menu", "9 Ghanaian favourites with photos and prices. Edit anytime."],
                  [false, "Start with an empty menu", "Add your own dishes from the dashboard."],
                ].map(([v, t, s]) => (
                  <button key={String(t)} onClick={() => setSample(v as boolean)} className={`nb flex w-full items-center gap-4 p-5 text-left transition hover:-translate-y-0.5 ${sample === v ? "bg-mint shadow-[5px_5px_0_#0b130f]" : "bg-white"}`}>
                    <span className="flex-1"><b className="block text-lg">{t as string}</b><span className="text-sm font-medium text-ink/75">{s as string}</span></span>
                    {sample === v && <span className="pop flex h-7 w-7 items-center justify-center rounded-full bg-forest text-white"><Check size={16} strokeWidth={3} /></span>}
                  </button>
                ))}
              </div>
            )}

            {step === 4 && (
              <div className="relative text-center">
                {Array.from({ length: 18 }).map((_, i) => (
                  <span key={i} className="pointer-events-none absolute top-0 h-3 w-3 rounded-sm" style={{ left: `${(i * 37) % 100}%`, background: ["#ffc501", "#ff884d", "#02c27f", "#8c77ec", "#e11d8f"][i % 5], animation: `confetti ${1.6 + (i % 5) * 0.3}s ${(i % 6) * 0.12}s ease-in both` }} />
                ))}
                <span className="pop mx-auto flex h-24 w-24 items-center justify-center rounded-full border-2 border-ink bg-leaf shadow-[5px_5px_0_#0b130f]"><Check size={46} strokeWidth={3} /></span>
                <h1 className="mt-6 text-4xl font-extrabold tracking-tight">You&apos;re all set{name ? `, ${name}` : ""}!</h1>
                <p className="mt-2 font-medium text-ink/75">Your storefront is live. What would you like to do first?</p>
                <div className="mt-8 grid gap-3">
                  <Link href={`/s/${slug}`} className="btn btn-green !py-4">View my storefront</Link>
                  <Link href="/dashboard" className="btn btn-white !py-4">Open the POS terminal</Link>
                  <Link href="/dashboard/qr" className="btn btn-sun !py-4">Get my QR menu</Link>
                </div>
              </div>
            )}
          </div>
        </div>

        {step < 4 && (
          <div className="mx-auto flex w-full max-w-lg items-center justify-between pb-4">
            <button onClick={() => setStep((s) => Math.max(0, s - 1))} className={`btn btn-white ${step === 0 ? "invisible" : ""}`}><ArrowLeft size={16} /> Back</button>
            <Button onClick={next} disabled={!canNext || busy}>{busy ? "Setting up…" : step === 3 ? "Finish setup" : "Continue"} <ArrowRight size={16} /></Button>
          </div>
        )}
      </main>
    </div>
  );
}
