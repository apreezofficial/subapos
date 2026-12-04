import { notFound } from "next/navigation";
import { db, MENU } from "@/lib/db";
import Storefront from "./Storefront";

export const dynamic = "force-dynamic";

export default async function StorePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const store = db.stores.get(slug);
  if (!store) notFound();
  return <Storefront store={store} menu={MENU} />;
}
