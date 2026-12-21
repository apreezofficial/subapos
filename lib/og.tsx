import { ImageResponse } from "next/og";
import { siteUrl } from "@/lib/seo";

export const OG_SIZE = { width: 1200, height: 630 };

type Card = { tag: string; title: string; sub: string; accent?: string; bg?: string; footer?: string };

const TICKETS = [
  ["Placed", "2x Jollof, 1x Waakye", "Table 4", "#f5c542"],
  ["Preparing", "3x Fried chicken", "Table 2", "#f0a27a"],
  ["Ready", "1x Banku and tilapia", "Pickup", "#bfe5d0"],
] as const;

/** Branded 1200x630 share card: light, with the headline on the left and a small preview of the POS on the right. */
export function ogCard({ tag, title, sub, footer }: Card) {
  const host = footer ?? siteUrl().replace(/^https?:\/\//, "");
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#ffffff", color: "#0b130f", padding: "56px 64px" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 600, paddingRight: 24 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ width: 52, height: 52, borderRadius: 14, background: "#0c513f", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontSize: 30, fontWeight: 800 }}>P</div>
            <div style={{ display: "flex", fontSize: 32, fontWeight: 800, letterSpacing: -1 }}>Pasta<span style={{ color: "#0c513f" }}>POS</span></div>
            <div style={{ marginLeft: 8, display: "flex", padding: "8px 18px", borderRadius: 999, background: "#e6f3ec", color: "#08382b", fontSize: 20, fontWeight: 700 }}>{tag}</div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div style={{ fontSize: title.length > 38 ? 56 : 66, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2.5, display: "flex" }}>{title}</div>
            <div style={{ fontSize: 28, lineHeight: 1.35, color: "#0b130f99", display: "flex" }}>{sub}</div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
            <div style={{ display: "flex", padding: "16px 34px", borderRadius: 999, background: "#0c513f", color: "#fff", fontSize: 26, fontWeight: 700 }}>Get started</div>
            <div style={{ display: "flex", fontSize: 24, color: "#0b130f99" }}>{host}</div>
          </div>
        </div>

        <div style={{ display: "flex", flex: 1, flexDirection: "column", justifyContent: "center", gap: 16, paddingLeft: 24 }}>
          <div style={{ display: "flex", flexDirection: "column", padding: 26, borderRadius: 28, background: "#f7f7f4" }}>
            <div style={{ display: "flex", fontSize: 18, color: "#0b130f99", fontWeight: 600 }}>Today&apos;s sales</div>
            <div style={{ display: "flex", fontSize: 50, fontWeight: 800, letterSpacing: -2, marginTop: 4 }}>GHS 2,450.00</div>
            <div style={{ display: "flex", alignItems: "flex-end", gap: 10, height: 64, marginTop: 14 }}>
              {[28, 40, 34, 52, 44, 62, 56].map((h, i) => <div key={i} style={{ display: "flex", width: 34, height: h, borderRadius: 8, background: i === 5 ? "#0c513f" : "#bfe5d0" }} />)}
            </div>
          </div>
          {TICKETS.map(([stage, items, where, color]) => (
            <div key={stage} style={{ display: "flex", alignItems: "center", gap: 14, padding: "16px 22px", borderRadius: 22, background: "#ffffff", border: "2px solid #0b130f14" }}>
              <div style={{ display: "flex", padding: "6px 14px", borderRadius: 999, background: color, fontSize: 18, fontWeight: 700 }}>{stage}</div>
              <div style={{ display: "flex", flex: 1, fontSize: 20, fontWeight: 600 }}>{items}</div>
              <div style={{ display: "flex", fontSize: 18, color: "#0b130f80" }}>{where}</div>
            </div>
          ))}
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
