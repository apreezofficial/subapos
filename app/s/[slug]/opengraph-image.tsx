import { ImageResponse } from "next/og";
import { getStoreSettings, usableImage } from "@/lib/store-data";
import { OG_SIZE } from "@/lib/og";

export const alt = "Order online";
export const size = OG_SIZE;
export const contentType = "image/png";
export const dynamic = "force-dynamic";

const KIND = { restaurant: "Restaurant", cafe: "Cafe", retail: "Shop" } as const;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const store = await getStoreSettings(slug);
  const brand = store?.primaryColor ?? "#0c513f";
  const name = store?.name ?? "PastaPOS store";
  const header = store ? usableImage(store.headerImage) : "";
  const logo = store ? usableImage(store.logo) : "";
  const kind = store ? KIND[store.type] ?? "Store" : "Store";

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: `linear-gradient(135deg, ${brand} 0%, #0d1512 100%)`, color: "#fff", padding: 64 }}>
        <div style={{ position: "absolute", left: -120, bottom: -160, width: 420, height: 420, borderRadius: 420, background: "#ffffff", opacity: 0.08, display: "flex" }} />
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, paddingRight: 40 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            {logo ? <img src={logo} alt="" width={72} height={72} style={{ width: 72, height: 72, borderRadius: 20, objectFit: "cover", background: "#fff" }} /> : (
              <div style={{ width: 72, height: 72, borderRadius: 20, background: "#ffffff", color: brand, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 42, fontWeight: 800 }}>{name.slice(0, 1).toUpperCase()}</div>
            )}
            <div style={{ padding: "8px 22px", borderRadius: 999, background: "rgba(255,255,255,0.18)", fontSize: 26, fontWeight: 700, display: "flex" }}>{kind}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div style={{ fontSize: name.length > 22 ? 64 : name.length > 12 ? 78 : 92, fontWeight: 800, lineHeight: 1.04, letterSpacing: -2, display: "flex", flexWrap: "wrap" }}>{name}</div>
            <div style={{ fontSize: 32, lineHeight: 1.3, color: "#e3ece8", display: "flex" }}>Order online. Pay securely. Track it live.</div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
            <div style={{ display: "flex", padding: "14px 34px", borderRadius: 999, background: "#ffffff", color: "#0d1512", fontSize: 28, fontWeight: 800 }}>Order now</div>
            <div style={{ display: "flex", fontSize: 24, color: "#c3d0ca" }}>Powered by PastaPOS</div>
          </div>
        </div>
        {header ? <img src={header} alt="" width={400} height={502} style={{ width: 400, height: 502, borderRadius: 36, objectFit: "cover", border: "6px solid rgba(255,255,255,0.9)" }} /> : (
          <div style={{ display: "flex", width: 400, height: 502, borderRadius: 36, background: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center", fontSize: 160, fontWeight: 800 }}>{name.slice(0, 1).toUpperCase()}</div>
        )}
      </div>
    ),
    OG_SIZE,
  );
}
