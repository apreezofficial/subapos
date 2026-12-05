"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BellRing } from "lucide-react";
import { enableNotifications, listen, notify } from "@/lib/realtime";
import { Armchair, BarChart3, ChefHat, ExternalLink, LayoutGrid, PackageCheck, Palette, QrCode, Wallet } from "lucide-react";
import Logo from "@/components/Logo";
import SoundToggle from "@/components/SoundToggle";

const nav = [
  ["/dashboard", "Terminal", LayoutGrid],
  ["/dashboard/kitchen", "Kitchen", ChefHat],
  ["/dashboard/tables", "Tables", Armchair],
  ["/dashboard/pickup", "Pickup", PackageCheck],
  ["/dashboard/reports", "Reports", BarChart3],
  ["/dashboard/payments", "Payments", Wallet],
  ["/dashboard/builder", "Storefront", Palette],
  ["/dashboard/qr", "QR menus", QrCode],
] as const;

/** Orders still in the kitchen (placed, preparing or ready). */
function useActiveOrders() {
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    const load = () => fetch("/api/orders?store=a-plus-restaurant").then((r) => r.json())
      .then((d) => { if (alive) setN((d.orders ?? []).filter((o: { status: string }) => o.status !== "picked_up").length); })
      .catch(() => {});
    load();
    const t = setInterval(load, 4000);
    return () => { alive = false; clearInterval(t); };
  }, []);
  return n;
}

function Badge({ n }: { n: number }) {
  if (!n) return null;
  return <span key={n} aria-label={`${n} active orders`} className="pop ml-auto flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-ink bg-tangerine px-1.5 text-xs font-extrabold text-white">{n}</span>;
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const active = useActiveOrders();
  const [perm, setPerm] = useState<string>("default");

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- read browser permission after mount */
    if (typeof Notification !== "undefined") setPerm(Notification.permission);
    /* eslint-enable react-hooks/set-state-in-effect */
    // Live alerts: online orders and kitchen-ready tickets raise a system notification.
    return listen("a-plus-restaurant", (ev, d) => {
      const tag = String(d.tag ?? "");
      if (ev === "order.created" && d.source === "online") notify("New online order", `#${tag} · ${String(d.customer && (d.customer as { name?: string }).name)} · GH₵${Number(d.total).toFixed(2)}`, `order-${d.id}`);
      if (ev === "order.updated" && d.status === "ready") notify("Order ready", `#${tag} is ready to call out`, `ready-${d.id}`);
    });
  }, []);
  return (
    <div className="flex h-screen bg-cream text-ink print:block print:h-auto">
      <aside className="hidden w-64 shrink-0 flex-col border-r-2 border-ink bg-white p-5 md:flex print:hidden overflow-y-auto">
        <Link href="/"><Logo /></Link>
        <p className="mb-2 mt-9 px-3 text-[10px] font-extrabold uppercase tracking-widest text-ink/40">Workspace</p>
        <nav className="space-y-1.5">
          {nav.map(([href, label, Icon]) => {
            const on = path === href;
            return (
              <Link key={href} href={href} className={`flex items-center gap-3 rounded-2xl border-2 px-4 py-3 text-sm font-bold transition ${on ? "border-ink bg-butter shadow-[3px_3px_0_#0b130f]" : "border-transparent text-ink/60 hover:bg-cream hover:text-ink"}`}>
                <Icon size={18} /> {label}
                {href === "/dashboard/kitchen" && <Badge n={active} />}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto space-y-3">
          <Link href="/s/a-plus-restaurant" target="_blank" className="flex items-center justify-between rounded-2xl border-2 border-ink bg-sun px-4 py-3 text-sm font-extrabold transition hover:-translate-y-0.5">
            View live store <ExternalLink size={15} />
          </Link>
          <div className="flex items-center gap-3 rounded-2xl bg-cream p-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-ink bg-tangerine font-extrabold text-white">D</span>
            <div className="min-w-0 flex-1 leading-tight"><p className="text-sm font-extrabold">Demo Owner</p><p className="truncate text-xs font-medium text-ink/50">A Plus Restaurant</p></div>
            <SoundToggle className="!h-9 !w-9" />
          </div>
          {perm === "default" && (
            <button onClick={async () => setPerm(await enableNotifications())} className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-ink bg-white px-3 py-2 text-xs font-extrabold transition hover:-translate-y-0.5"><BellRing size={14} /> Turn on order alerts</button>
          )}
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col print:block">
        <div className="flex items-center gap-2 overflow-x-auto border-b-2 border-ink bg-white p-2 md:hidden print:hidden">
          {nav.map(([href, label]) => (
            <Link key={href} href={href} className={`shrink-0 rounded-full border-2 px-4 py-2 text-sm font-bold ${path === href ? "border-ink bg-butter" : "border-transparent text-ink/60"}`}>{label}{href === "/dashboard/kitchen" && active > 0 && <span className="ml-1.5 rounded-full bg-tangerine px-1.5 text-[11px] font-extrabold text-white">{active}</span>}</Link>
          ))}
          <SoundToggle className="ml-auto !h-9 !w-9 shrink-0" />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto print:overflow-visible">{children}</div>
      </div>
    </div>
  );
}
