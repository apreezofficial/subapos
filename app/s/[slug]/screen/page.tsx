"use client";
import { use, useEffect, useState } from "react";

/** Public now-serving display. Shows only anonymous order numbers, never names, phones or items. */
export default function Screen({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const [d, setD] = useState<{ ready: string[]; preparing: string[] }>({ ready: [], preparing: [] });

  useEffect(() => {
    const load = () => fetch(`/api/public/now-serving?store=${slug}`).then((r) => r.json()).then(setD).catch(() => {});
    const first = setTimeout(load, 0);
    const t = setInterval(load, 2500);
    return () => { clearTimeout(first); clearInterval(t); };
  }, [slug]);

  return (
    <div className="grid min-h-screen grid-cols-1 bg-night text-white md:grid-cols-[1.4fr_1fr]">
      <section className="bg-forest p-8 sm:p-12">
        <h1 className="text-xs font-extrabold uppercase tracking-[0.3em] text-sun sm:text-sm">Now serving</h1>
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3">
          {d.ready.map((t) => <div key={t} className="pop flex aspect-[4/3] items-center justify-center rounded-3xl border-4 border-sun bg-forest-deep text-5xl font-extrabold text-sun sm:text-6xl">{t}</div>)}
        </div>
        {!d.ready.length && <p className="mt-10 text-2xl font-bold text-white/40">Your number appears here when it&apos;s ready.</p>}
      </section>
      <section className="p-8 sm:p-12">
        <h2 className="text-xs font-extrabold uppercase tracking-[0.3em] text-white/50 sm:text-sm">Preparing</h2>
        <div className="mt-8 grid grid-cols-3 gap-3">
          {d.preparing.map((t) => <div key={t} className="flex aspect-square items-center justify-center rounded-2xl bg-night-2 text-2xl font-extrabold text-white/80 sm:text-3xl">{t}</div>)}
        </div>
        {!d.preparing.length && <p className="mt-10 font-bold text-white/30">No orders in the kitchen.</p>}
      </section>
    </div>
  );
}
