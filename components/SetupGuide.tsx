"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Check, ChevronRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const HIDE_KEY = "pastapos:setup-guide-hidden";

type Step = { id: string; title: string; why: string; href: string; button: string; done: boolean };

/** Walks a new owner through the first things to do, in order. Each step ticks itself off when the real data shows it is done. */
export default function SetupGuide() {
  const [steps, setSteps] = useState<Step[] | null>(null);
  const [hidden, setHidden] = useState(() => { try { return typeof window !== "undefined" && localStorage.getItem(HIDE_KEY) === "1"; } catch { return false; } });

  useEffect(() => {
    (async () => {
      const get = (u: string) => fetch(u).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      const [floor, menu, team, shift, orders] = await Promise.all([
        get("/api/floor"), get("/api/menu"), get("/api/team"), get("/api/shift"), get("/api/orders"),
      ]);
      const tables = floor?.tables?.length ?? 0;
      const dishes = menu?.products?.length ?? 0;
      const staff = team?.staff?.length ?? 0;
      const drawerOpen = !!shift?.shift;
      const sold = (orders?.orders?.length ?? 0) > 0;
      setSteps([
        { id: "tables", title: "Tell us how many tables you have", why: "So customers and staff can pick a table.", href: "/dashboard/tables", button: "Set up tables", done: tables > 0 },
        { id: "menu", title: "Add your dishes", why: "Customers and staff can only order what is on the menu.", href: "/dashboard/menu", button: "Add dishes", done: dishes > 0 },
        { id: "staff", title: "Invite your staff", why: "Each person gets their own login and only sees what their job needs.", href: "/dashboard/team", button: "Invite staff", done: staff > 1 },
        { id: "drawer", title: "Start your cash drawer", why: "Open it when your shift starts, so cash sales are recorded.", href: "/dashboard/reports", button: "Open cash drawer", done: drawerOpen },
        { id: "sale", title: "Make one test order", why: "Sell something once to check everything works before real customers arrive.", href: "/dashboard", button: "Make an order", done: sold },
      ]);
    })();
  }, []);

  if (!steps || hidden) return null;
  const doneCount = steps.filter((s) => s.done).length;
  if (doneCount === steps.length) return null;
  const next = steps.find((s) => !s.done);

  return (
    <Card className="col-span-full mx-3 mt-3 gap-4 p-4 sm:mx-5 sm:p-5" aria-label="Get your restaurant ready">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-base font-extrabold">Get your restaurant ready</p>
          <p className="text-sm font-medium text-ink/75">Do these in order. {doneCount} of {steps.length} done.</p>
        </div>
        <button onClick={() => { try { localStorage.setItem(HIDE_KEY, "1"); } catch { /* ignore */ } setHidden(true); }} aria-label="Hide this checklist" className="rounded-lg p-1 text-ink/60 hover:bg-cream"><X size={16} /></button>
      </div>
      <ol className="space-y-2">
        {steps.map((s, i) => (
          <li key={s.id} className={`flex flex-wrap items-center gap-3 rounded-xl p-3 ${s.id === next?.id ? "bg-forest/10 ring-1 ring-forest/30" : ""}`}>
            <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${s.done ? "bg-forest text-white" : "bg-white ring-1 ring-ink/20"}`}>
              {s.done ? <Check size={15} /> : i + 1}
            </span>
            <div className="min-w-[12rem] flex-1">
              <p className={`font-bold ${s.done ? "text-ink/60 line-through" : ""}`}>{s.title}</p>
              {s.id === next?.id && <p className="text-sm font-medium text-ink/75">{s.why}</p>}
            </div>
            {s.id === next?.id && (
              <Button asChild size="sm" className="ml-10 sm:ml-0"><Link href={s.href}>{s.button} <ChevronRight size={14} /></Link></Button>
            )}
          </li>
        ))}
      </ol>
    </Card>
  );
}
