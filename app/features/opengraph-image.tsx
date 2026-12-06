import { ogCard } from "@/lib/og";

export const alt = "PastaPOS features";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return ogCard({ tag: "Features", title: "Everything your restaurant needs.", sub: "Waiter app, kitchen display, QR menus, loyalty, inventory and reports.", accent: "#7be0b4" });
}
