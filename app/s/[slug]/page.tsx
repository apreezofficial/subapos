import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { getStoreSettings } from "@/lib/store-data";
import { db, MENU } from "@/lib/db";
import { verifyTable } from "@/lib/token";
import { laravelOn, lvStoreData, lvTableValid } from "@/lib/laravel";
import Storefront from "./Storefront";

export const dynamic = "force-dynamic";

const KIND = { restaurant: "restaurant", cafe: "cafe", retail: "shop" } as const;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const store = await getStoreSettings(slug);
  if (!store) return { title: "Store not found", robots: { index: false, follow: false } };
  const title = `${store.name} | Order online`;
  const description = `Order from ${store.name}, a ${KIND[store.type] ?? "store"} on PastaPOS. Browse the menu, pay securely with mobile money or card, and track your order live.`;
  const path = `/s/${slug}`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", siteName: store.name, title, description, url: path, locale: "en_GH" },
    twitter: { card: "summary_large_image", title, description },
    appleWebApp: { title: store.name },
  };
}

export async function generateViewport({ params }: { params: Promise<{ slug: string }> }): Promise<Viewport> {
  const { slug } = await params;
  const store = await getStoreSettings(slug);
  return { themeColor: store?.primaryColor ?? "#0c513f", width: "device-width", initialScale: 1 };
}

export default async function StorePage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ table?: string; t?: string }> }) {
  const { slug } = await params;
  const { table, t } = await searchParams;
  // Only a correctly signed QR token counts as a table; a hand-edited URL is treated as a normal online order.
  if (laravelOn()) {
    const data = await lvStoreData(slug);
    if (!data) notFound();
    const tableInfo = table && t && (await lvTableValid(slug, table, t)) ? { table, token: t } : null;
    return <Storefront store={data.store} menu={data.menu} tableInfo={tableInfo} />;
  }
  const store = db.stores.get(slug);
  if (!store) notFound();
  const tableInfo = table && t && verifyTable(slug, table, t) ? { table, token: t } : null;
  return <Storefront store={store} menu={MENU} tableInfo={tableInfo} />;
}
