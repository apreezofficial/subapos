import { ogCard } from "@/lib/og";

export const alt = "Set up PastaPOS";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return ogCard({ tag: "Get started", title: "Set up your restaurant in minutes.", sub: "Create your account, brand your store and start taking orders.", accent: "#f5c542" });
}
