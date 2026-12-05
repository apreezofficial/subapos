import { notFound } from "next/navigation";
import { db, MENU } from "@/lib/db";
import { verifyTable } from "@/lib/token";
import Storefront from "./Storefront";

export const dynamic = "force-dynamic";

export default async function StorePage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ table?: string; t?: string }> }) {
  const { slug } = await params;
  const { table, t } = await searchParams;
  const store = db.stores.get(slug);
  if (!store) notFound();
  // Only a correctly signed QR token counts as a table; a hand-edited URL is treated as a normal online order.
  const tableInfo = table && t && verifyTable(slug, table, t) ? { table, token: t } : null;
  return <Storefront store={store} menu={MENU} tableInfo={tableInfo} />;
}
