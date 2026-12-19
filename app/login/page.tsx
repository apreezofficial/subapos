"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { LogIn } from "lucide-react";
import Logo from "@/components/Logo";
import { play } from "@/lib/sounds";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";

function LoginForm() {
  const next = useSearchParams().get("next");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [demo, setDemo] = useState(false);
  const [challenge, setChallenge] = useState("");
  const [code, setCode] = useState("");

  useEffect(() => { fetch("/api/config").then((r) => r.json()).then((c) => setDemo(!c.laravel)).catch(() => {}); }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(""); setBusy(true);
    try {
      const r = await fetch("/api/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(challenge ? { challenge, code } : { email, password }), signal: AbortSignal.timeout(15000) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { play("error"); setErr(d.error ?? "Could not sign in."); setBusy(false); if (challenge && /too long|too many/i.test(d.error ?? "")) { setChallenge(""); setCode(""); } return; }
      if (d.mfaRequired) { setChallenge(d.challenge); setBusy(false); return; } // password was right: ask for the authenticator code
      play("success");
      // A full page load (not a client-side route change) so the new session cookie is used from the first request.
      window.location.assign(d.user?.role === "platform" ? "/platform" : next && next.startsWith("/dashboard") ? next : "/dashboard");
    } catch {
      play("error");
      setErr("Could not reach the server. Check your connection and try again.");
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-cream px-4 py-10">
      <Card className="pop w-full max-w-sm p-7 p-4">
        <Link href="/"><Logo /></Link>
        <h1 className="mt-6 text-2xl font-extrabold tracking-tight">Sign in</h1>
        <p className="mt-1 text-sm font-medium text-ink/75">Open your terminal, kitchen and storefront.</p>
        {demo ? (
          <div className="mt-5 rounded-2xl bg-butter p-4 text-sm font-semibold">
            This copy is running in demo mode, so there is no sign-in. <Link href="/dashboard" className="font-extrabold underline">Open the dashboard</Link>.
          </div>
        ) : (
          <form onSubmit={submit} className="mt-5 space-y-3">
            {challenge ? (
              <>
                <p className="text-sm font-semibold text-ink/70">Open your authenticator app and type the 6-digit code. Lost your phone? Use one of your recovery codes instead.</p>
                <Input className="text-center text-lg tracking-widest" inputMode="text" autoComplete="one-time-code" autoFocus placeholder="123456" aria-label="Authenticator code" value={code} onChange={(e) => setCode(e.target.value)} required />
              </>
            ) : (
              <>
                <Input  type="email" autoComplete="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                <Input  type="password" autoComplete="current-password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              </>
            )}
            {err && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-600">{err}</p>}
            <Button disabled={busy || (challenge ? !code : !email || !password)} className="w-full !py-3.5" data-sound="off"><LogIn size={16} /> {busy ? "Signing in…" : challenge ? "Verify and sign in" : "Sign in"}</Button>
            {challenge && <button type="button" onClick={() => { setChallenge(""); setCode(""); setErr(""); }} className="w-full text-center text-sm font-bold text-ink/75 underline">Back</button>}
          </form>
        )}
        <p className="mt-5 text-center text-sm font-medium text-ink/75">New here? <Link href="/setup" className="font-extrabold text-forest underline">Set up your business</Link></p>
      </Card>
    </div>
  );
}

export default function Login() {
  return <Suspense fallback={null}><LoginForm /></Suspense>;
}
