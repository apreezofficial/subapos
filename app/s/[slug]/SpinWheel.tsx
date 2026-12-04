"use client";
import { useState } from "react";
import { SPIN_PRIZES } from "@/lib/prizes";

const COLORS = ["#16b3a0", "#f26a1b", "#7c3aed", "#f59e0b"];

export default function SpinWheel({ onClose, slug }: { onClose: () => void; slug: string }) {
  const [rot, setRot] = useState(0);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const seg = 360 / SPIN_PRIZES.length;

  async function spin() {
    if (busy) return;
    setBusy(true);
    setResult(null);
    const { index, prize } = await fetch("/api/spin", { method: "POST" }).then((r) => r.json());
    // pointer is at top; segment i centre sits at i*seg+seg/2 clockwise from top
    const target = 360 * 5 + (360 - (index * seg + seg / 2));
    setRot((r) => r - (r % 360) + target);
    setTimeout(() => {
      setBusy(false);
      const text = prize.kind === "none" ? "Try again!" : `You won ${prize.label}!`;
      setResult(text);
      if (prize.kind === "percent" || prize.kind === "amount") {
        localStorage.setItem(`subapos:reward:${slug}`, JSON.stringify(prize));
      }
    }, 4200);
  }

  const gradient = `conic-gradient(${SPIN_PRIZES.map((_, i) => `${COLORS[i]} ${i * seg}deg ${(i + 1) * seg}deg`).join(",")})`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div className="w-full max-w-xs rounded-3xl bg-[#111] p-6 text-center text-white" onClick={(e) => e.stopPropagation()}>
        <p className="text-left text-[10px] font-bold uppercase tracking-widest text-amber-400">Spin to win</p>
        <p className="mb-4 text-left text-lg font-bold">Spin-It</p>
        <div className="relative mx-auto h-56 w-56">
          <div className="absolute -top-2 left-1/2 z-10 h-0 w-0 -translate-x-1/2 border-x-8 border-t-[14px] border-x-transparent border-t-white" />
          <div
            className="relative h-full w-full rounded-full border-4 border-amber-300"
            style={{ background: gradient, transform: `rotate(${rot}deg)`, transition: "transform 4s cubic-bezier(.17,.67,.2,1)" }}
          >
            {SPIN_PRIZES.map((p, i) => (
              <span
                key={p.label}
                className="absolute left-1/2 top-1/2 text-[10px] font-extrabold"
                style={{ transform: `translate(-50%,-50%) rotate(${i * seg + seg / 2}deg) translateY(-62px)` }}
              >
                {p.label}
              </span>
            ))}
          </div>
          <div className="absolute left-1/2 top-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#111] text-amber-300">★</div>
        </div>
        <button onClick={spin} disabled={busy} className="mt-5 w-40 rounded-full bg-amber-400 py-2 font-extrabold text-black disabled:opacity-60">
          SPIN
        </button>
        <p className="mt-3 h-5 text-sm">{result}</p>
      </div>
    </div>
  );
}
