"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import AuthShell, { AUTH_BUTTON, AUTH_INPUT, AUTH_LABEL } from "@/components/AuthShell";
import { play } from "@/lib/sounds";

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
    <AuthShell
      title="Welcome back"
      subtitle="Open your terminal, kitchen and storefront."
      footer={<>New here? <Link href="/setup" className="font-semibold text-forest underline decoration-forest/30 underline-offset-4 hover:decoration-forest">Set up your business</Link></>}
    >
      {demo ? (
        <div className="rounded-2xl bg-[#f7f6f1] p-4 text-sm font-medium">
          This copy is running in demo mode, so there is no sign-in. <Link href="/dashboard" className="font-semibold underline">Open the dashboard</Link>.
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {challenge ? (
            <div>
              <p className="mb-3 text-sm text-ink/60">Open your authenticator app and type the 6-digit code. Lost your phone? Use one of your recovery codes instead.</p>
              <label htmlFor="code" className={AUTH_LABEL}>Authenticator code</label>
              <input id="code" className={`${AUTH_INPUT} text-center text-lg tracking-widest`} inputMode="text" autoComplete="one-time-code" autoFocus placeholder="123456" value={code} onChange={(e) => setCode(e.target.value)} required />
            </div>
          ) : (
            <>
              <div>
                <label htmlFor="email" className={AUTH_LABEL}>Email</label>
                <input id="email" className={AUTH_INPUT} type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <div>
                <label htmlFor="password" className={AUTH_LABEL}>Password</label>
                <input id="password" className={AUTH_INPUT} type="password" autoComplete="current-password" placeholder="Your password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              </div>
            </>
          )}
          {err && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600">{err}</p>}
          <button disabled={busy || (challenge ? !code : !email || !password)} className={AUTH_BUTTON} data-sound="off">{busy ? "Signing in…" : challenge ? "Verify and sign in" : "Sign in"}</button>
          {challenge && <button type="button" onClick={() => { setChallenge(""); setCode(""); setErr(""); }} className="w-full text-center text-sm font-medium text-ink/60 underline">Back</button>}
        </form>
      )}
    </AuthShell>
  );
}

export default function Login() {
  return <Suspense fallback={null}><LoginForm /></Suspense>;
}
