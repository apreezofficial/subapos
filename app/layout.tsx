import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import SoundProvider from "@/components/SoundProvider";
import PwaRegister from "@/components/PwaRegister";

const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"], weight: ["400", "500", "600", "700", "800"] });

export const metadata: Metadata = {
  title: "PastaPOS: the all-in-one restaurant POS",
  description: "Orders, kitchen, storefront, QR menus and a WhatsApp AI sales agent. One POS for your whole restaurant.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "PastaPOS", statusBarStyle: "default" },
  icons: { icon: "/icons/icon.svg", apple: "/icons/icon.svg" },
};

export const viewport: Viewport = { themeColor: "#0c513f", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${jakarta.variable} h-full antialiased`}>
      <body className="min-h-full">{children}<SoundProvider /><PwaRegister /></body>
    </html>
  );
}
