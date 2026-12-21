"use client";
import { useState } from "react";
import { AlertCircle, Check, Copy, ShieldCheck } from "lucide-react";
import { play } from "@/lib/sounds";
import { api } from "@/lib/api";
import { useSession } from "@/components/SessionProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const field = "rounded-xl border border-ink/15 bg-white px-3 py-2 text-sm font-semibold outline-none focus:ring-4 focus:ring-forest/20";

/** Extra login code with an authenticator app. Used in Settings and on the platform console, which will not open without it. */
export default function MfaPanel({ required = false }: { required?: boolean }) {
  const { user } = useSession();
  const [on, setOn] = useState(!!user.mfaEnabled);
  const [secret, setSecret] = useState<{ secret: string; uri: string } | null>(null);
  const [code, setCode] = useState("");
  const [codes, setCodes] = useState<string[]>([]);
  const [off, setOff] = useState({ open: false, password: "", code: "" });
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(false);

  async function start() { const r = await api("/api/x/mfa/setup", "POST", {}); if (!r.ok) return setErr(r.error); setErr(""); setSecret(r.data); }
  async function enable(e: React.FormEvent) {
    e.preventDefault();
    const r = await api("/api/x/mfa/enable", "POST", { code });
    if (!r.ok) { play("error"); return setErr(r.error); }
    play("success"); setErr(""); setOn(true); setSecret(null); setCode(""); setCodes(r.data.recovery_codes ?? []);
  }
  async function disable(e: React.FormEvent) {
    e.preventDefault();
    const r = await api("/api/x/mfa/disable", "POST", { password: off.password, code: off.code });
    if (!r.ok) { play("error"); return setErr(r.error); }
    play("pop"); setErr(""); setOn(false); setOff({ open: false, password: "", code: "" });
  }
  async function copyCodes() { try { await navigator.clipboard.writeText(codes.join("\n")); setCopied(true); } catch { /* the codes are on screen */ } }

  return (
    <section className="rounded-2xl border border-ink/15 bg-white p-4">
      <h2 className="flex items-center gap-2 font-extrabold"><ShieldCheck size={17} /> Extra login code {on && <span className="rounded-full border border-ink/15 bg-forest/20 px-2 py-0.5 text-[11px]">On</span>}</h2>
      <p className="mt-1 text-xs font-medium text-ink/70">{required ? "The platform console needs this before it opens. " : ""}After your password, you type a 6-digit code from an authenticator app on your phone (Google Authenticator, Microsoft Authenticator, Authy and others).</p>
      {err && <p role="alert" className="mt-3 flex items-center gap-2 text-sm font-bold text-red-700"><AlertCircle size={15} /> {err}</p>}

      {codes.length > 0 && (
        <div className="mt-3 rounded-xl border-2 border-dashed border-ink/40 bg-cream p-3">
          <p className="text-xs font-bold text-ink/70">Save these recovery codes somewhere safe. Each works once if you lose your phone. They are shown only now.</p>
          <ul className="mt-2 grid grid-cols-2 gap-1 font-mono text-sm font-bold">{codes.map((c) => <li key={c}>{c}</li>)}</ul>
          <div className="mt-2 flex gap-2"><Button variant="outline" size="sm" onClick={copyCodes}><Copy size={13} /> {copied ? "Copied" : "Copy"}</Button><Button size="sm" onClick={() => { setCodes([]); if (required) window.location.reload(); }}><Check size={13} /> I saved them</Button></div>
        </div>
      )}

      {!on && !secret && <Button size="sm" onClick={start} className="mt-3">Set up two-step sign-in</Button>}
      {secret && (
        <form onSubmit={enable} className="mt-3 space-y-2">
          <p className="text-sm font-semibold">1. In your authenticator app choose &ldquo;Add account&rdquo; and enter this key (or open the link on your phone):</p>
          <p className="break-all rounded-lg bg-cream px-3 py-2 font-mono text-sm font-extrabold">{secret.secret}</p>
          <a href={secret.uri} className="text-xs font-bold text-forest underline">Open in an authenticator app</a>
          <p className="text-sm font-semibold">2. Type the 6-digit code it shows:</p>
          <div className="flex gap-2"><input className={`${field} w-36 text-center tracking-widest`} inputMode="numeric" autoComplete="one-time-code" placeholder="123456" aria-label="Authenticator code" value={code} onChange={(e) => setCode(e.target.value)} required /><Button size="sm">Turn on</Button></div>
        </form>
      )}
      {on && !required && !off.open && <Button variant="outline" size="sm" onClick={() => setOff({ ...off, open: true })} className="mt-3">Turn off</Button>}
      {off.open && (
        <form onSubmit={disable} className="mt-3 flex flex-wrap gap-2">
          <Input className={field} type="password" required placeholder="Your password" aria-label="Your password" value={off.password} onChange={(e) => setOff({ ...off, password: e.target.value })} />
          <input className={`${field} w-36`} required placeholder="Code" aria-label="Code or recovery code" value={off.code} onChange={(e) => setOff({ ...off, code: e.target.value })} />
          <Button variant="outline" size="sm">Turn off</Button>
        </form>
      )}
    </section>
  );
}
