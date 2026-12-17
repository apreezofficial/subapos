import type { Metadata } from "next";
import PlatformShell from "./PlatformShell";

export const metadata: Metadata = { title: { default: "Platform", template: "%s | PastaPOS Platform" }, robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <PlatformShell>{children}</PlatformShell>;
}
