import { ogCard } from "@/lib/og";

export const alt = "PastaPOS frequently asked questions";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return ogCard({ tag: "FAQ", title: "Questions, answered.", sub: "Hardware, offline mode, storefronts, payments and more.", accent: "#c9b6ff" });
}
