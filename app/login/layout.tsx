import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({ title: "Sign in", description: "Sign in to PastaPOS to manage orders, the kitchen and your storefront.", path: "/login" });

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
