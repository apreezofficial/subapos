"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChefHat, ExternalLink, LayoutGrid, Palette, QrCode } from "lucide-react";
import Logo from "@/components/Logo";

const nav = [
  ["/dashboard", "Terminal", LayoutGrid],
  ["/dashboard/kitchen", "Kitchen", ChefHat],
  ["/dashboard/builder", "Storefront", Palette],
] as const;

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return (
    <div className="flex h-screen bg-night text-white">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-white/10 p-5 md:flex">
        <Link href="/"><Logo dark /></Link>
        <nav className="mt-10 space-y-1.5">
          {nav.map(([href, label, Icon]) => {
            const on = path === href;
            return (
              <Link key={href} href={href} className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-bold transition ${on ? "bg-sun text-ink" : "text-white/65 hover:bg-white/5 hover:text-white"}`}>
                <Icon size={18} /> {label}
              </Link>
            );
          })}
          <Link href="/s/a-plus-restaurant/qr" target="_blank" className="flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-bold text-white/65 transition hover:bg-white/5 hover:text-white"><QrCode size={18} /> QR menus</Link>
        </nav>
        <Link href="/s/a-plus-restaurant" target="_blank" className="mt-auto flex items-center justify-between rounded-2xl border border-white/10 bg-night-2 p-4 text-sm font-bold transition hover:border-sun">
          <span>View live store</span><ExternalLink size={16} />
        </Link>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex gap-1 overflow-x-auto border-b border-white/10 p-2 md:hidden">
          {nav.map(([href, label]) => (
            <Link key={href} href={href} className={`rounded-full px-4 py-2 text-sm font-bold ${path === href ? "bg-sun text-ink" : "text-white/70"}`}>{label}</Link>
          ))}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
