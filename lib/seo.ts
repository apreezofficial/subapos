import type { Metadata } from "next";

export const SITE_NAME = "PastaPOS";
export const SITE_TAGLINE = "The all-in-one restaurant POS";

/** Public origin of the site. Set NEXT_PUBLIC_SITE_URL in production so share links and OG images resolve absolutely. */
export const siteUrl = () => {
  const raw = process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : process.env.NODE_ENV === "production" ? "https://subapos.pxxl.pro" : "http://localhost:3000");
  return raw.replace(/\/$/, "");
};

type Meta = { title: string; description: string; path: string; noindex?: boolean };

/** One place to build a page's title, description, canonical, Open Graph and Twitter tags. The OG image comes from the route's opengraph-image file. */
export function pageMeta({ title, description, path, noindex }: Meta): Metadata {
  const full = `${title} | ${SITE_NAME}`;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", siteName: SITE_NAME, title: full, description, url: path, locale: "en_GH" },
    twitter: { card: "summary_large_image", title: full, description },
    ...(noindex ? { robots: { index: false, follow: false } } : {}),
  };
}
