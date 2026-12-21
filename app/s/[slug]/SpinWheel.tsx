"use client";
import { useState } from "react";
import { Star, X } from "lucide-react";
import { SPIN_PRIZES } from "@/lib/prizes";
import { play } from "@/lib/sounds";

const COLORS = ["#0c513f", "#ffc501", "#f1f3ef", "#08382b"]; // the brand palette: forest, gold, paper, deep green

export default function SpinWheel({ onClose, slug, title = "Spin-to-win", text, sound = true }: { onClose: () => void; slug: string; title?: string; text?: string; sound?: boolean }) {
  const tick = (n: Parameters<typeof play>[0]) => { if (sound) play(n); };
  const [rot, setRot] = useState(0);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ text: string; win: boolean } | null>(null);
  const seg = 360 / SPIN_PRIZES.length;

  async function spin() {
    if (busy) return;
    setBusy(true);
    setResult(null);
    const { index, prize, rewardToken } = await fetch("/api/spin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug }) }).then((r) => r.json());
    const target = 360 * 6 + (360 - (index * seg + seg / 2));
    setRot((r) => r - (r % 360) + target);
    // Decelerating ticks that follow the wheel slowing down.
    const N = 32;
    for (let i = 1; i <= N; i++) setTimeout(() => tick("spinTick"), 4200 * (1 - Math.pow(1 - i / N, 2.2)));
    setTimeout(() => {
      setBusy(false);
      const win = prize.kind !== "none";
      tick(win ? "win" : "lose");
      setResult({ text: win ? `You won ${prize.label}!` : "Not this time. Try again!", win });
      if (rewardToken && (prize.kind === "percent" || prize.kind === "amount")) localStorage.setItem(`pastapos:reward:${slug}`, JSON.stringify({ ...prize, token: rewardToken }));
    }, 4300);
  }

  const gradient = `conic-gradient(${SPIN_PRIZES.map((_, i) => `${COLORS[i]} ${i * seg}deg ${(i + 1) * seg}deg`).join(",")})`;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/70 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="pop relative w-full max-w-sm rounded-[2rem] border-2 border-sun bg-night p-7 text-center text-white" onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} className="absolute right-4 top-4 rounded-full bg-white/10 p-2 transition hover:rotate-90" aria-label="Close"><X size={16} /></button>
        <p className="text-left text-[10px] font-extrabold uppercase tracking-widest text-sun">Play &amp; win</p>
        <p className="mb-1 text-left text-2xl font-extrabold">{title}</p>
        {text && <p className="mb-5 text-left text-sm font-medium text-white/75">{text}</p>}
        <div className="relative mx-auto h-64 w-64">
          <div className="absolute -top-3 left-1/2 z-10 h-0 w-0 -translate-x-1/2 border-x-[10px] border-t-[18px] border-x-transparent border-t-white drop-shadow" />
          <div className="relative h-full w-full rounded-full border-[5px] border-sun shadow-[0_0_40px_rgba(255,197,1,.35)]" style={{ background: gradient, transform: `rotate(${rot}deg)`, transition: "transform 4.2s cubic-bezier(.12,.7,.15,1)" }}>
            {SPIN_PRIZES.map((p, i) => (
              <span key={p.label} className="absolute left-1/2 top-1/2 text-[11px] font-extrabold text-ink" style={{ transform: `translate(-50%,-50%) rotate(${i * seg + seg / 2}deg) translateY(-76px)` }}>
                {p.label}
              </span>
            ))}
          </div>
          <div className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-sun bg-night text-sun"><Star size={20} fill="currentColor" /></div>
        </div>
        <button data-sound="off" onClick={() => { tick("whoosh"); spin(); }} disabled={busy} className="btn btn-sun mt-6 w-44">{busy ? "Spinning…" : "SPIN"}</button>
        <p className={`mt-4 h-6 text-sm font-extrabold ${result?.win ? "pop text-sun" : "text-white/70"}`}>{result?.text}</p>
      </div>
    </div>
  );
}
