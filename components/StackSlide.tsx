"use client";
import { useEffect, useRef } from "react";

/**
 * Sticky stacking: each slide pins to the top while the next one slides over it.
 * Slides taller than the screen (phones) get a negative `top` so their bottom can be read before they pin.
 */
export default function StackSlide({ children, z = 0 }: { children: React.ReactNode; z?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const set = () => { el.style.top = `${Math.min(0, window.innerHeight - el.offsetHeight)}px`; };
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    window.addEventListener("resize", set);
    return () => { ro.disconnect(); window.removeEventListener("resize", set); };
  }, []);
  return (
    <div ref={ref} className="sticky top-0 rounded-t-[2rem] border-t-2 border-ink bg-cream shadow-[0_-12px_30px_rgba(11,19,15,.12)]" style={{ zIndex: z }}>
      <div className="overflow-hidden rounded-t-[calc(2rem-2px)]">{children}</div>
    </div>
  );
}
