"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronLeft } from "lucide-react";
import Logo from "@/components/Logo";

const SLIDES = [
  { img: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&fm=jpg&q=75&w=1600", title: "Run your whole restaurant from one screen.", sub: "Orders, kitchen, tables and payments, together." },
  { img: "https://images.bolt.eu/store/2025/2025-10-29/e0570d57-a7c1-40f6-8b8f-23e4ba2e3765.png", title: "Every order reaches the kitchen the second it is paid.", sub: "No lost tickets, no shouting across the room." },
  { img: "https://accrabites.com/images/JollofChickenClassic-2-p-800.png", title: "Built for restaurants in Ghana.", sub: "Mobile money, card and cash, all in one place." },
] as const;
const SECONDS = 6;

/** Field and button styles shared by the sign-in forms. */
export const AUTH_LABEL = "mb-1.5 block text-sm font-medium text-ink/80";
export const AUTH_INPUT = "h-12 w-full rounded-xl border border-transparent bg-[#f2f3ef] px-4 text-base outline-none transition placeholder:text-ink/35 focus:border-forest focus:bg-white focus:ring-4 focus:ring-forest/10";
export const AUTH_BUTTON = "inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-forest text-sm font-semibold text-white transition-colors hover:bg-forest-deep disabled:cursor-not-allowed disabled:opacity-45";

function Photo({ src, className = "" }: { src: string; className?: string }) {
  const [bad, setBad] = useState(false);
  if (bad) return <div className={`bg-forest ${className}`} />;
  return <img src={src} alt="" referrerPolicy="no-referrer" onError={() => setBad(true)} className={`object-cover ${className}`} />;
}

/** Half photo, half form. The photo side rotates through short captions; on a phone it becomes a banner above the form. */
export default function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: React.ReactNode; footer?: React.ReactNode }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % SLIDES.length), SECONDS * 1000);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="grid min-h-dvh bg-white lg:grid-cols-2">
      {/* Photo side (desktop) */}
      <aside className="relative hidden overflow-hidden bg-night lg:block">
        {SLIDES.map((s, n) => <Photo key={s.img} src={s.img} className={`absolute inset-0 h-full w-full transition-opacity duration-1000 ${n === i ? "opacity-100" : "opacity-0"}`} />)}
        <div className="absolute inset-0 bg-gradient-to-t from-night/90 via-night/20 to-night/40" />
        <style>{`@keyframes auth-fill { from { transform: scaleX(0); } to { transform: scaleX(1); } }`}</style>
        <div className="absolute inset-x-10 top-8 flex gap-2" aria-hidden>
          {SLIDES.map((s, n) => (
            <span key={s.img} className="h-1 flex-1 overflow-hidden rounded-full bg-white/30">
              <span key={n === i ? `on-${i}` : `off-${n}`} className="block h-full origin-left rounded-full bg-white" style={n < i ? { transform: "scaleX(1)" } : n === i ? { animation: `auth-fill ${SECONDS}s linear forwards` } : { transform: "scaleX(0)" }} />
            </span>
          ))}
        </div>
        <div className="absolute left-10 top-16"><Link href="/" aria-label="PastaPOS home"><Logo size={40} /></Link></div>
        <div className="absolute inset-x-10 bottom-12 text-white">
          <h2 key={i} className="rise max-w-md text-balance text-4xl font-semibold leading-[1.08] tracking-[-0.03em]">{SLIDES[i].title}</h2>
          <p key={`p${i}`} className="rise mt-3 max-w-md text-base leading-7 text-white/75" style={{ animationDelay: ".08s" }}>{SLIDES[i].sub}</p>
        </div>
      </aside>

      <div className="flex flex-col">
        {/* Banner (phone) */}
        <div className="relative h-48 overflow-hidden bg-night lg:hidden">
          <Photo src={SLIDES[0].img} className="absolute inset-0 h-full w-full" />
          <div className="absolute inset-0 bg-gradient-to-t from-night/85 via-night/40 to-night/30" />
          <Link href="/" aria-label="Back to the website" className="absolute left-4 top-4 flex size-10 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur"><ChevronLeft size={20} /></Link>
          <div className="absolute inset-x-6 bottom-5 text-white">
            <h1 className="text-3xl font-semibold tracking-[-0.03em]">{title}</h1>
            <p className="mt-1 text-sm text-white/80">{subtitle}</p>
          </div>
        </div>

        <div className="flex flex-1 items-start justify-center px-6 py-8 lg:items-center lg:py-12">
          <div className="w-full max-w-[400px]">
            <Link href="/" aria-label="Back to the website" className="mb-8 hidden size-10 items-center justify-center rounded-full border border-ink/10 text-ink/70 transition-colors hover:bg-ink/5 lg:flex"><ChevronLeft size={18} /></Link>
            <div className="hidden lg:block">
              <h1 className="text-3xl font-semibold tracking-[-0.03em]">{title}</h1>
              <p className="mt-1.5 text-sm text-ink/55">{subtitle}</p>
            </div>
            <div className="lg:mt-7">{children}</div>
            {footer && <div className="mt-6 text-center text-sm text-ink/55">{footer}</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
