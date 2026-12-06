import { ogCard } from "@/lib/og";

export const alt = "PastaPOS online storefront";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return ogCard({ tag: "Storefront", title: "Your own branded online store.", sub: "Design it in minutes, then take orders and payments online.", accent: "#8fd3ff" });
}
