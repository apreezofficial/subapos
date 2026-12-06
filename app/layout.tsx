import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import SoundProvider from "@/components/SoundProvider";
import PwaRegister from "@/components/PwaRegister";
import { SITE_NAME, siteUrl } from "@/lib/seo";

const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"], weight: ["400", "500", "600", "700", "800"] });

const DESC = "Orders, kitchen, storefront, QR menus and a WhatsApp AI sales agent. One POS for your whole restaurant.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "PastaPOS: the all-in-one restaurant POS", template: "%s | PastaPOS" },
  description: DESC,
  applicationName: SITE_NAME,
  keywords: ["restaurant POS", "Ghana", "mobile money", "QR menu", "online ordering", "kitchen display", "Paystack"],
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: SITE_NAME, title: "PastaPOS: the all-in-one restaurant POS", description: DESC, url: "/", locale: "en_GH" },
  twitter: { card: "summary_large_image", title: "PastaPOS: the all-in-one restaurant POS", description: DESC },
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
