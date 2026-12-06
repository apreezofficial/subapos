import { notFound } from "next/navigation";
import { db, MENU } from "@/lib/db";
import { verifyTable } from "@/lib/token";
import { laravelOn, lvStoreData, lvTableValid } from "@/lib/laravel";
import Storefront from "./Storefront";

export const dynamic = "force-dynamic";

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
