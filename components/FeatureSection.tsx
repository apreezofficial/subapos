import { Check } from "lucide-react";
import Reveal from "./Reveal";
import StackSlide from "./StackSlide";

/** One feature: big heading + sub + copy on one side, a device mockup on the other. Alternates left/right. */
export default function FeatureSection({
  n, tag, title, sub, body, points, bg, flip = false, children, mock,
}: {
  n?: number; tag: string; title: string; sub: string; body: string; points: string[]; bg: string; flip?: boolean; children?: React.ReactNode; mock?: React.ReactNode;
}) {
  return (
    <StackSlide z={n ?? 1}>
    <section className={`${bg} flex min-h-[100svh] items-center px-5 pb-16 pt-28 sm:pb-20`}>
      <div className={`mx-auto grid w-full max-w-6xl items-center gap-10 lg:grid-cols-2 lg:gap-16 ${flip ? "lg:[&>*:first-child]:order-2" : ""}`}>
        <Reveal>
          <span className="inline-flex items-center gap-2 rounded-full border-2 border-ink bg-white px-3 py-1 text-xs font-extrabold uppercase tracking-widest">
            {n && <span className="text-tangerine">{String(n).padStart(2, "0")}</span>} {tag}
          </span>
          <h2 className="mt-4 text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">{title}</h2>
          <p className="mt-3 text-xl font-bold text-forest sm:text-2xl">{sub}</p>
          <p className="mt-4 max-w-md text-base font-medium leading-relaxed text-ink/70">{body}</p>
          <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
            {points.map((p) => (
              <li key={p} className="flex items-center gap-2.5 text-sm font-bold">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-leaf"><Check size={11} strokeWidth={3.5} /></span>{p}
              </li>
            ))}
          </ul>
        </Reveal>
        <Reveal delay={120} className="flex justify-center">{mock ?? children}</Reveal>
      </div>
    </section>
    </StackSlide>
  );
}
