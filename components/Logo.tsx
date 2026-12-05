import { ShoppingBag } from "lucide-react";

export default function Logo({ dark = false, size = 40 }: { dark?: boolean; size?: number }) {
  return (
    <span className="inline-flex items-center gap-2.5 font-extrabold tracking-tight">
      <span className="flex items-center justify-center rounded-xl border-2 border-ink bg-tangerine text-white" style={{ width: size, height: size }}>
        <ShoppingBag size={size * 0.55} strokeWidth={2.4} />
      </span>
      <span className={`text-xl ${dark ? "text-white" : "text-ink"}`}>
        Pasta<span className={dark ? "text-sun" : "text-forest"}>POS</span>
      </span>
    </span>
  );
}
