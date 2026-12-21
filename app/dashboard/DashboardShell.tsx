"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Armchair, BarChart3, BellRing, ChefHat, ExternalLink, LayoutGrid, LogOut, PackageCheck, Boxes, Users, CalendarClock, Receipt, Settings as Cog, Warehouse, UtensilsCrossed, Palette, QrCode, Wallet, ShoppingBag, type LucideIcon } from "lucide-react";
import Logo from "@/components/Logo";
import SessionProvider, { useSession } from "@/components/SessionProvider";
import SoundToggle from "@/components/SoundToggle";
import PageGuide from "@/components/PageGuide";
import { Separator } from "@/components/ui/separator";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarInset,
  SidebarMenu, SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarRail, SidebarTrigger,
} from "@/components/ui/sidebar";
import { enableNotifications, listen, notify } from "@/lib/realtime";
import { startBeams } from "@/lib/beams";
import { roleLabel } from "@/lib/roles";

type NavItem = readonly [href: string, label: string, Icon: LucideIcon];

/** The side menu, in sections, so a person sees the few things they need first. */
const SECTIONS: { title: string; items: NavItem[] }[] = [
  { title: "Every day", items: [
    ["/dashboard", "Sell", LayoutGrid],
    ["/dashboard/kitchen", "Kitchen", ChefHat],
    ["/dashboard/tables", "Tables", Armchair],
    ["/dashboard/pickup", "Collect orders", PackageCheck],
  ] },
  { title: "Money", items: [
    ["/dashboard/reports", "Reports", BarChart3],
  ] },
  { title: "Manage", items: [
    ["/dashboard/menu", "Menu", UtensilsCrossed],
    ["/dashboard/stock", "Stock", Boxes],
    ["/dashboard/inventory", "Ingredients", Warehouse],
    ["/dashboard/expenses", "Expenses", Receipt],
    ["/dashboard/reservations", "Table bookings", CalendarClock],
    ["/dashboard/team", "Staff", Users],
  ] },
  { title: "Setup", items: [
    ["/dashboard/settings", "Settings", Cog],
    ["/dashboard/payments", "Payments", Wallet],
    ["/dashboard/builder", "Online shop", Palette],
    ["/dashboard/qr", "QR codes", QrCode],
  ] },
];
const nav: NavItem[] = SECTIONS.flatMap((s) => s.items);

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

function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { user, business, laravel } = useSession();
  const active = useActiveOrders(business.slug, user.role !== "stock");
  const [perm, setPerm] = useState<string>("default");

  const allowed = ACCESS[user.role] ?? ACCESS.cashier;
  const visible = (href: string) => allowed === "all" || allowed.includes(href);
  const items = nav.filter(([href]) => visible(href));
  const sections = SECTIONS.map((s) => ({ title: s.title, items: s.items.filter(([href]) => visible(href)) })).filter((s) => s.items.length > 0);
  const canOpen = visible(path);
  const here = nav.find(([href]) => href === path);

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

  if (!canOpen) return <div className="flex h-dvh items-center justify-center bg-cream font-semibold text-ink/70">Loading…</div>;

  return (
    <SidebarProvider className="h-dvh min-h-0 bg-cream text-ink print:block print:h-auto">
      <Sidebar collapsible="icon" className="print:hidden">
        <SidebarHeader>
          <Link href="/" aria-label="PastaPOS home" className="flex h-10 items-center px-2">
            <span className="group-data-[collapsible=icon]:hidden"><Logo /></span>
            <span className="hidden size-8 items-center justify-center rounded-lg bg-forest text-white group-data-[collapsible=icon]:flex"><ShoppingBag size={16} /></span>
          </Link>
        </SidebarHeader>

        <SidebarContent>
          {sections.map((section) => (
            <SidebarGroup key={section.title}>
              <SidebarGroupLabel>{section.title}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {section.items.map(([href, label, Icon]) => (
                    <SidebarMenuItem key={href}>
                      <SidebarMenuButton asChild isActive={path === href} tooltip={label}>
                        <Link href={href}><Icon /><span>{label}</span></Link>
                      </SidebarMenuButton>
                      {href === "/dashboard/kitchen" && active > 0 && <SidebarMenuBadge className="bg-tangerine text-white">{active}</SidebarMenuBadge>}
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </SidebarContent>

        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton asChild tooltip="View live store">
                <Link href={`/s/${business.slug}`} target="_blank"><ExternalLink /><span>View live store</span></Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            {perm === "default" && (
              <SidebarMenuItem>
                <SidebarMenuButton tooltip="Turn on order alerts" onClick={async () => { const p = await enableNotifications(); setPerm(p); if (p === "granted") void startBeams(business.slug); }}>
                  <BellRing /><span>Turn on order alerts</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )}
            <SidebarMenuItem>
              <SidebarMenuButton size="lg" tooltip={`${user.name}: sign out`} onClick={signOut}>
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-forest text-sm font-semibold text-white">{user.name[0]?.toUpperCase()}</span>
                <span className="grid min-w-0 flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">{user.name}</span>
                  <span className="truncate text-xs text-muted-foreground">{roleLabel(user.role)} · {business.name}</span>
                </span>
                <LogOut className="ml-auto size-4 text-muted-foreground" />
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>

      <SidebarInset className="min-h-0 min-w-0 overflow-hidden bg-cream print:block print:overflow-visible">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b border-border/60 bg-white/90 px-3 backdrop-blur print:hidden">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-1 h-5" />
          <p className="truncate text-sm font-semibold">{here?.[1] ?? "Dashboard"}</p>
          <div className="ml-auto flex items-center gap-2">
            <PageGuide path={path} icon />
            <SoundToggle className="!h-9 !w-9" />
          </div>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto print:overflow-visible">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <SessionProvider><TooltipProvider delayDuration={200}><Shell>{children}</Shell></TooltipProvider></SessionProvider>;
}
