"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Fragment, useEffect, useState } from "react";
import { Armchair, BarChart3, BellRing, ChefHat, ExternalLink, LayoutGrid, LogOut, PackageCheck, Boxes, Users, CalendarClock, Receipt, Settings as Cog, Warehouse, UtensilsCrossed, Palette, QrCode, Wallet } from "lucide-react";
import Logo from "@/components/Logo";
import SessionProvider, { useSession } from "@/components/SessionProvider";
import SoundToggle from "@/components/SoundToggle";
import { enableNotifications, listen, notify } from "@/lib/realtime";
import { startBeams } from "@/lib/beams";
import { roleLabel } from "@/lib/roles";
import PageGuide from "@/components/PageGuide";

/** Groups in the side menu, so a person sees the few things they need first. */
const GROUP_START: Record<string, string> = { "/dashboard": "Every day", "/dashboard/menu": "Manage", "/dashboard/reports": "Money", "/dashboard/settings": "Setup" };

const nav = [
  ["/dashboard", "Sell", LayoutGrid],
  ["/dashboard/kitchen", "Kitchen", ChefHat],
  ["/dashboard/tables", "Tables", Armchair],
  ["/dashboard/pickup", "Collect orders", PackageCheck],
  ["/dashboard/reports", "Reports", BarChart3],
  ["/dashboard/menu", "Menu", UtensilsCrossed],
  ["/dashboard/stock", "Stock", Boxes],
  ["/dashboard/inventory", "Ingredients", Warehouse],
  ["/dashboard/expenses", "Expenses", Receipt],
  ["/dashboard/reservations", "Table bookings", CalendarClock],
  ["/dashboard/team", "Staff", Users],
  ["/dashboard/settings", "Settings", Cog],
  ["/dashboard/payments", "Payments", Wallet],
  ["/dashboard/builder", "Online shop", Palette],
  ["/dashboard/qr", "QR codes", QrCode],
] as const;

/** What each role can open. Laravel enforces this on every request; this only hides what would be refused anyway. */
const ACCESS: Record<string, string[] | "all"> = {
  owner: "all", manager: "all",
  cashier: ["/dashboard", "/dashboard/kitchen", "/dashboard/tables", "/dashboard/pickup", "/dashboard/reports", "/dashboard/qr", "/dashboard/reservations"],
  waiter: ["/dashboard", "/dashboard/kitchen", "/dashboard/tables", "/dashboard/pickup", "/dashboard/qr", "/dashboard/reservations"],
  kitchen: ["/dashboard/kitchen", "/dashboard/pickup", "/dashboard/tables"],
  pickup: ["/dashboard/pickup"],
  stock: ["/dashboard/stock", "/dashboard/inventory", "/dashboard/expenses"],
  accountant: ["/dashboard/reports", "/dashboard/payments", "/dashboard/inventory", "/dashboard/expenses"],
};

/** Orders still in the kitchen (placed, preparing or ready). */
function useActiveOrders(slug: string, enabled: boolean) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const load = () => fetch(`/api/orders?store=${slug}`).then((r) => r.json())
      .then((d) => { if (alive) setN((d.orders ?? []).filter((o: { status: string }) => o.status !== "picked_up").length); })
      .catch(() => {});
    load();
    const t = setInterval(load, 4000);
    return () => { alive = false; clearInterval(t); };
  }, [slug, enabled]);
  return n;
}

function Badge({ n }: { n: number }) {
  if (!n) return null;
  return <span key={n} aria-label={`${n} active orders`} className="pop ml-auto flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-ink bg-tangerine px-1.5 text-xs font-extrabold text-white">{n}</span>;
}

function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { user, business, laravel } = useSession();
  const active = useActiveOrders(business.slug, user.role !== "stock");
  const [perm, setPerm] = useState<string>("default");

  const allowed = ACCESS[user.role] ?? ACCESS.cashier;
  const items = nav.filter(([href]) => allowed === "all" || allowed.includes(href));
  const canOpen = allowed === "all" || allowed.includes(path);

  // The platform administrator has no restaurant here: their console is /platform.
  useEffect(() => { if (user.role === "platform") router.replace("/platform"); }, [user.role, router]);

  // A role that can't see this screen goes to its first allowed one.
  useEffect(() => { if (!canOpen && items[0]) router.replace(items[0][0]); }, [canOpen, items, router]);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- read browser permission after mount */
    if (typeof Notification !== "undefined") setPerm(Notification.permission);
    /* eslint-enable react-hooks/set-state-in-effect */
    // Already allowed on this device: make sure it is registered for push notifications too.
    void startBeams(business.slug);
    // Live alerts: online orders and kitchen-ready tickets raise a system notification.
    return listen(business.slug, (ev, d) => {
      const tag = String(d.tag ?? "");
      if (ev === "order.created" && d.source === "online") notify("New online order", `#${tag} · ${String(d.customer && (d.customer as { name?: string }).name)} · GH₵${Number(d.total).toFixed(2)}`, `order-${d.id}`);
      if (ev === "order.updated" && d.status === "ready") notify("Order ready", `#${tag} is ready to call out`, `ready-${d.id}`);
    });
  }, [business.slug]);

  async function signOut() {
    await fetch("/api/session", { method: "DELETE" });
    router.replace(laravel ? "/login" : "/");
  }

  if (!canOpen) return <div className="flex h-dvh items-center justify-center bg-cream font-bold text-ink/70">Loading…</div>;

  return (
    <div className="flex h-dvh bg-cream text-ink print:block print:h-auto">
      <aside className="hidden w-64 shrink-0 flex-col overflow-y-auto border-r-2 border-ink bg-white p-5 md:flex print:hidden">
        <Link href="/"><Logo /></Link>
        <p className="mb-2 mt-9 px-3 text-[10px] font-extrabold uppercase tracking-widest text-ink/70">Workspace</p>
        <nav className="space-y-1.5">
          {items.map(([href, label, Icon]) => {
            const on = path === href;
            const head = GROUP_START[href];
            return (
              <Fragment key={href}>
              {head && <p className="mt-4 px-4 pb-1 text-[11px] font-extrabold uppercase tracking-widest text-ink/55">{head}</p>}
              <Link key={href} href={href} className={`flex items-center gap-3 rounded-2xl border-2 px-4 py-3 text-sm font-bold transition ${on ? "border-ink bg-butter shadow-[3px_3px_0_#0b130f]" : "border-transparent text-ink/75 hover:bg-cream hover:text-ink"}`}>
                <Icon size={18} /> {label}
                {href === "/dashboard/kitchen" && <Badge n={active} />}
              </Link>
              </Fragment>
            );
          })}
        </nav>
        <div className="mt-auto space-y-3 pt-6">
          <Link href={`/s/${business.slug}`} target="_blank" className="flex items-center justify-between rounded-2xl border-2 border-ink bg-sun px-4 py-3 text-sm font-extrabold transition hover:-translate-y-0.5">
            View live store <ExternalLink size={15} />
          </Link>
          <div className="px-1"><PageGuide path={path} icon /></div>
          <div className="flex items-center gap-3 rounded-2xl bg-cream p-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-tangerine font-extrabold text-white">{user.name[0]?.toUpperCase()}</span>
            <div className="min-w-0 flex-1 leading-tight"><p className="truncate text-sm font-extrabold">{user.name}</p><p className="truncate text-xs font-medium text-ink/70">{roleLabel(user.role)} · {business.name}</p></div>
            <SoundToggle className="!h-9 !w-9" />
          </div>
          {perm === "default" && (
            <button onClick={async () => { const p = await enableNotifications(); setPerm(p); if (p === "granted") void startBeams(business.slug); }} className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-ink bg-white px-3 py-2 text-xs font-extrabold transition hover:-translate-y-0.5"><BellRing size={14} /> Turn on order alerts</button>
          )}
          <button onClick={signOut} className="flex w-full items-center justify-center gap-2 rounded-2xl px-3 py-2 text-xs font-bold text-ink/70 transition hover:bg-cream hover:text-ink"><LogOut size={14} /> Sign out</button>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col print:block">
        <div className="flex items-center gap-2 overflow-x-auto border-b-2 border-ink bg-white p-2 md:hidden print:hidden">
          {items.map(([href, label]) => (
            <Link key={href} href={href} className={`shrink-0 rounded-full border-2 px-4 py-2 text-sm font-bold ${path === href ? "border-ink bg-butter" : "border-transparent text-ink/75"}`}>{label}{href === "/dashboard/kitchen" && active > 0 && <span className="ml-1.5 rounded-full bg-tangerine px-1.5 text-[11px] font-extrabold text-white">{active}</span>}</Link>
          ))}
          <PageGuide path={path} icon />
          <SoundToggle className="ml-auto !h-9 !w-9 shrink-0" />
          <button onClick={signOut} aria-label="Sign out" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink/70"><LogOut size={16} /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto print:overflow-visible">{children}</div>
      </div>
    </div>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <SessionProvider><Shell>{children}</Shell></SessionProvider>;
}
