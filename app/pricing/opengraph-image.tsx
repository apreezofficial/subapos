import { ogCard } from "@/lib/og";

export const alt = "PastaPOS pricing";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return ogCard({ tag: "Pricing", title: "One simple price. Everything included.", sub: "GHS 300 a month or GHS 3,000 a year. No hidden fees.", accent: "#f5c542" });
}
