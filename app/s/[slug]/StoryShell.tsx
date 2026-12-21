import Link from "next/link";
import { MapPin, Phone } from "lucide-react";
import { type StoreSettings } from "@/lib/db";

/** The shared frame of the About and Visit pages: the restaurant's name and colour, with the same links everywhere. */
export default function StoryShell({ store, slug, active, children }: { store: StoreSettings; slug: string; active: "about" | "visit" | "menu"; children: React.ReactNode }) {
  const brand = store.primaryColor || "#0c513f";
  const link = (href: string, label: string, key: typeof active) => (
    <Link href={href} className={`rounded-full px-4 py-2 text-sm font-bold ${active === key ? "text-white" : "text-ink/75 hover:bg-ink/5"}`} style={active === key ? { background: brand } : undefined}>{label}</Link>
  );
  return (
    <div className="min-h-dvh bg-cream text-ink">
      <header className="border-b border-ink/10 bg-white">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <Link href={`/s/${slug}`} className="text-lg font-extrabold tracking-tight">{store.name}</Link>
          <nav aria-label="Pages" className="flex flex-wrap gap-1">
            {link(`/s/${slug}`, "Menu", "menu")}
            {link(`/s/${slug}/about`, "About us", "about")}
            {link(`/s/${slug}/visit`, "Visit us", "visit")}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-10">{children}</main>
      <footer className="mx-auto max-w-4xl px-4 pb-10 text-sm font-medium text-ink/70">
        <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-ink/10 pt-6">
          {store.phone && <span className="flex items-center gap-1.5"><Phone size={14} /> {store.phone}</span>}
          {store.city && <span className="flex items-center gap-1.5"><MapPin size={14} /> {store.city}</span>}
          <Link href={`/s/${slug}`} className="font-bold underline" style={{ color: brand }}>Order online</Link>
        </div>
      </footer>
    </div>
  );
}

