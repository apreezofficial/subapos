import { ImageResponse } from "next/og";
import { siteUrl } from "@/lib/seo";

export const OG_SIZE = { width: 1200, height: 630 };

type Card = { tag: string; title: string; sub: string; accent: string; bg?: string; footer?: string };

/** Branded 1200x630 share card. Every marketing page passes its own tag, headline and accent so previews look distinct. */
export function ogCard({ tag, title, sub, accent, bg = "#0c513f", footer }: Card) {
  const host = footer ?? siteUrl().replace(/^https?:\/\//, "");
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: `linear-gradient(135deg, ${bg} 0%, #062d23 100%)`, color: "#fff", position: "relative" }}>
        <div style={{ position: "absolute", right: -140, top: -140, width: 520, height: 520, borderRadius: 520, background: accent, opacity: 0.22, display: "flex" }} />
        <div style={{ position: "absolute", right: 90, bottom: -170, width: 340, height: 340, borderRadius: 340, background: accent, opacity: 0.14, display: "flex" }} />
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div style={{ width: 56, height: 56, borderRadius: 16, background: accent, display: "flex", alignItems: "center", justifyContent: "center", color: "#062d23", fontSize: 34, fontWeight: 800 }}>P</div>
          <div style={{ fontSize: 34, fontWeight: 800, letterSpacing: -0.5 }}>PastaPOS</div>
          <div style={{ marginLeft: 12, padding: "8px 20px", borderRadius: 999, border: `2px solid ${accent}`, color: accent, fontSize: 24, fontWeight: 700, display: "flex" }}>{tag}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 22, maxWidth: 960 }}>
          <div style={{ fontSize: title.length > 38 ? 68 : 82, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2, display: "flex" }}>{title}</div>
          <div style={{ fontSize: 34, lineHeight: 1.3, color: "#cfe8de", display: "flex" }}>{sub}</div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 26, color: "#9ccdbd" }}>
          <div style={{ display: "flex" }}>{host}</div>
          <div style={{ display: "flex", gap: 10 }}>
            {[accent, "#ffffff", accent].map((c, i) => <div key={i} style={{ width: 14, height: 14, borderRadius: 14, background: c, opacity: i === 1 ? 0.5 : 1, display: "flex" }} />)}
          </div>
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
