import { Check } from "lucide-react";
import Reveal from "./Reveal";

/** One feature: heading and copy on one side, a device mockup on the other. Alternates left/right on plain white and soft cream. */
export default function FeatureSection({
  n, tag, title, sub, body, points, flip = false, children, mock,
}: {
  n?: number; tag: string; title: string; sub: string; body: string; points: string[]; bg?: string; flip?: boolean; children?: React.ReactNode; mock?: React.ReactNode;
}) {
  return (
    <section className={`snap-start ${n && n % 2 === 0 ? "bg-cream" : "bg-white"} px-5 py-14 sm:py-24`}>
      <div className={`mx-auto grid w-full max-w-6xl items-center gap-10 md:px-5 lg:grid-cols-2 lg:gap-16 ${flip ? "lg:[&>*:first-child]:order-2" : ""}`}>
        <Reveal>
          <span className="text-xs font-semibold uppercase tracking-[0.18em] text-forest">{n ? `${String(n).padStart(2, "0")} · ` : ""}{tag}</span>
          <h2 className="mt-3 text-balance text-3xl font-semibold leading-[1.05] tracking-[-0.045em] sm:text-5xl">{title}</h2>
          <p className="mt-3 text-lg font-medium text-ink/80 sm:text-xl">{sub}</p>
          <p className="mt-4 max-w-md text-base leading-7 text-ink/65">{body}</p>
          <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
            {points.map((p) => (
              <li key={p} className="flex items-center gap-2.5 text-sm font-medium">
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-mint text-forest"><Check size={11} strokeWidth={3.5} /></span>{p}
              </li>
            ))}
          </ul>
        </Reveal>
        <Reveal delay={120} className="flex justify-center">{mock ?? children}</Reveal>
      </div>
    </section>
  );
}
