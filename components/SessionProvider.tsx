"use client";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";

export type Session = { laravel: boolean; user: { name: string; email: string; role: string; branchId?: number | null; mfaEnabled?: boolean }; business: { slug: string; name: string; type: string } };
const Ctx = createContext<Session | null>(null);

/** Who is signed in, for every dashboard screen. Sends signed-out visitors to /login. */
export function useSession(): Session {
  const s = useContext(Ctx);
  if (!s) throw new Error("useSession must be used inside <SessionProvider>");
  return s;
}

export default function SessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const router = useRouter();
  const path = usePathname();

  useEffect(() => {
    let alive = true;
    fetch("/api/session").then(async (r) => {
      if (!alive) return;
      if (r.status === 401) return router.replace(`/login?next=${encodeURIComponent(path)}`);
      if (r.ok) setSession(await r.json());
    }).catch(() => {});
    return () => { alive = false; };
  }, [router, path]);

  if (!session) return <div className="flex h-dvh items-center justify-center bg-cream font-bold text-ink/50">Loading…</div>;
  return <Ctx.Provider value={session}>{children}</Ctx.Provider>;
}
