"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { AlertCircle } from "lucide-react";
import Logo from "@/components/Logo";
import { play } from "@/lib/sounds";
import { Button } from "@/components/ui/button";

type Info = { name: string | null; email: string; role_label: string; business: string; branch: string | null; expires_at: string };

/** The page behind an invitation link: see where you are joining, choose a password, and you are signed in. */
export default function Invite() {
  const { token } = useParams<{ token: string }>();
  const [info, setInfo] = useState<Info | null>(null);
  const [bad, setBad] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch(`/api/invitations/${token}`).then(async (r) => {
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return setBad(j.error ?? "This invitation link is not valid.");
      setInfo(j.invitation); setName(j.invitation.name ?? "");
    }).catch(() => setBad("Could not reach the server. Check your connection and try again."));
  }, [token]);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr(""); setBusy(true);
    const r = await fetch(`/api/invitations/${token}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, password }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { play("error"); setErr(j.error ?? "Could not create your account."); setBusy(false); return; }
    play("success");
    window.location.assign("/dashboard"); // a full load so the new session cookie is used from the first request
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-cream p-4">
      <div className="w-full max-w-md rounded-3xl border-2 border-ink bg-white p-6 sm:p-8">
        <Logo />
        {bad ? (
          <>
            <h1 className="mt-6 text-2xl font-extrabold">This link cannot be used</h1>
            <p role="alert" className="mt-2 flex items-start gap-2 text-sm font-semibold text-red-700"><AlertCircle size={16} className="mt-0.5 shrink-0" /> {bad}</p>
            <p className="mt-4 text-sm font-medium text-ink/60">Ask the person who invited you to send a new one.</p>
          </>
        ) : !info ? (
          <p className="mt-6 font-semibold text-ink/50">Checking your invitation…</p>
        ) : (
          <>
            <h1 className="mt-6 text-2xl font-extrabold tracking-tight">Join {info.business}</h1>
            <p className="mt-1 text-sm font-medium text-ink/60">You are invited as <b>{info.role_label}</b>{info.branch ? ` at ${info.branch}` : ""}. Choose a password to finish.</p>
            <form onSubmit={submit} className="mt-5 space-y-3">
              <input className="field" readOnly value={info.email} aria-label="Email" />
              <input className="field" required placeholder="Your name" aria-label="Your name" value={name} onChange={(e) => setName(e.target.value)} />
              <input className="field" type="password" required minLength={8} autoComplete="new-password" placeholder="Password (at least 8 characters)" aria-label="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
              {err && <p role="alert" className="flex items-center gap-2 text-sm font-bold text-red-700"><AlertCircle size={15} /> {err}</p>}
              <Button disabled={busy} className="w-full">{busy ? "Creating…" : "Create my account"}</Button>
            </form>
          </>
        )}
      </div>
    </main>
  );
}
