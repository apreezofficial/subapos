"use client";
import { useEffect } from "react";
import { LogOut } from "lucide-react";
import Logo from "@/components/Logo";
import SessionProvider, { useSession } from "@/components/SessionProvider";

function Gate({ children }: { children: React.ReactNode }) {
  const { user } = useSession();
  // Only the platform administrator belongs here; restaurant staff go back to their own dashboard.
  useEffect(() => { if (user.role !== "platform") window.location.replace("/dashboard"); }, [user.role]);
  if (user.role !== "platform") return null;
  async function out() { await fetch("/api/session", { method: "DELETE" }); window.location.assign("/login"); }
  return (
    <div className="min-h-dvh bg-cream text-ink">
      <header className="flex items-center gap-3 border-b-2 border-ink bg-white px-4 py-3 sm:px-7">
        <Logo size={32} />
        <span className="rounded-full border border-ink/15 bg-sun/60 px-2.5 py-0.5 text-xs font-extrabold">Platform</span>
        <span className="ml-auto hidden text-sm font-semibold text-ink/75 sm:block">{user.name}</span>
        <button onClick={out} aria-label="Sign out" className="flex h-10 w-10 items-center justify-center rounded-full border border-ink/15"><LogOut size={16} /></button>
      </header>
      {children}
    </div>
  );
}

export default function PlatformShell({ children }: { children: React.ReactNode }) {
  return <SessionProvider><Gate>{children}</Gate></SessionProvider>;
}
