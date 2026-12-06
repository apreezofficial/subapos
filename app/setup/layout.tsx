import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({ title: "Get started", description: "Create your PastaPOS account, brand your store and start taking orders in minutes.", path: "/setup" });

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
