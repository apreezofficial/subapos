"use client";
import { useEffect, useRef, useState } from "react";

/**
 * Draws any SVG paths inside it when it scrolls into view. Give each path `className="stroke"` and `pathLength={1}`.
 * Set `--d` on a path (style) to stagger. Plays once.
 */
export default function Draw({ children, className = "", threshold = 0.25 }: { children: React.ReactNode; className?: string; threshold?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setDrawn(true); io.disconnect(); } }, { threshold });
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);

  return <div ref={ref} aria-hidden className={`draw ${className}`} data-drawn={drawn}>{children}</div>;
}

/** A hand-drawn wavy underline that draws itself under a word. */
export function Scribble({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={`relative inline-block ${className}`}>
      {children}
      <Draw className="pointer-events-none absolute -bottom-1 left-0 h-[0.32em] w-full sm:-bottom-2" threshold={0.6}>
        <svg viewBox="0 0 300 18" preserveAspectRatio="none" className="h-full w-full overflow-visible" fill="none">
          <path className="stroke" pathLength={1} d="M3 11 C 50 2, 95 16, 150 8 S 250 13, 297 5" stroke="#0c513f" strokeWidth="4" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
      </Draw>
    </span>
  );
}

/** Concentric quarter rings that draw outward from a corner. */
export function Rings({ className = "" }: { className?: string }) {
  return (
    <Draw className={`pointer-events-none absolute ${className}`}>
      <svg viewBox="0 0 400 400" className="h-full w-full" fill="none">
        {[70, 130, 190, 250, 310, 370].map((r, i) => (
          <circle key={r} className="stroke" pathLength={1} cx="400" cy="400" r={r} stroke="#0c513f" strokeOpacity={0.22 - i * 0.025} strokeWidth="1.5" style={{ ["--d" as string]: `${i * 0.18}s` }} />
        ))}
      </svg>
    </Draw>
  );
}

/** Flowing wave lines across a section. */
export function Waves({ className = "", stroke = "#0c513f" }: { className?: string; stroke?: string }) {
  return (
    <Draw className={`pointer-events-none absolute inset-x-0 ${className}`} threshold={0.1}>
      <svg viewBox="0 0 1200 220" preserveAspectRatio="none" className="h-full w-full" fill="none">
        {[0, 1, 2, 3, 4].map((i) => (
          <path key={i} className="stroke" pathLength={1} d={`M0 ${60 + i * 28} Q150 ${10 + i * 28} 300 ${60 + i * 28} T600 ${60 + i * 28} T900 ${60 + i * 28} T1200 ${60 + i * 28}`} stroke={stroke} strokeOpacity={0.16} strokeWidth="1.5" vectorEffect="non-scaling-stroke" style={{ ["--d" as string]: `${i * 0.25}s` }} />
        ))}
      </svg>
    </Draw>
  );
}

/** A vertical line that draws down the page, with a dot at the end. */
export function DrawLine({ className = "" }: { className?: string }) {
  return (
    <Draw className={`pointer-events-none ${className}`} threshold={0.05}>
      <svg viewBox="0 0 20 400" preserveAspectRatio="none" className="h-full w-full overflow-visible" fill="none">
        <path className="stroke" pathLength={1} d="M10 0 V400" stroke="#0c513f" strokeOpacity={0.3} strokeWidth="1.5" vectorEffect="non-scaling-stroke" style={{ ["--len-dur" as string]: "2.4s" }} />
      </svg>
    </Draw>
  );
}
