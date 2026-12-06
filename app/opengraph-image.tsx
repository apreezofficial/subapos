import { ogCard } from "@/lib/og";

export const alt = "PastaPOS: the all-in-one restaurant POS";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return ogCard({ tag: "Restaurant POS", title: "Run your whole restaurant from one screen.", sub: "Orders, kitchen, QR menus, online store and payments in one POS.", accent: "#f5c542" });
}
