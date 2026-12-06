import { db, type StoreSettings } from "@/lib/db";
import { laravelOn, lvStoreData } from "@/lib/laravel";

/** Store lookup shared by the storefront page, its metadata and its share image. Works on both backends. */
export async function getStoreSettings(slug: string): Promise<StoreSettings | null> {
  if (laravelOn()) return (await lvStoreData(slug))?.store ?? null;
  return db.stores.get(slug) ?? null;
}

/** Only images an <img> in a share card can safely load. */
export const usableImage = (u: string) => (/^https?:\/\//.test(u) || /^data:image\/(png|jpe?g|webp|gif);base64,/.test(u) ? u : "");
