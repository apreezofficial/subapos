import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const pages: [string, number][] = [["", 1], ["/features", 0.8], ["/storefront", 0.8], ["/pricing", 0.8], ["/faq", 0.6], ["/setup", 0.7], ["/login", 0.4]];
  return pages.map(([path, priority]) => ({ url: `${siteUrl()}${path}`, lastModified: now, priority }));
}
