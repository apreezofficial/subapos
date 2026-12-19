"use client";
import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Check, Copy, KeyRound, MailPlus, X } from "lucide-react";
import { play } from "@/lib/sounds";
import { useSession } from "@/components/SessionProvider";
import { roleLabel } from "@/lib/roles";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Member = { id: number; name: string; email: string; phone: string | null; role: string; branch_id: number | null; is_active: boolean };
type Invite = { id: number; name: string | null; email: string; role: string; branch_id: number | null; expires_at: string };
type Branch = { id: number; name: string; address: string | null; is_default: boolean; is_active: boolean };
type Data = { staff: Member[]; invitations: Invite[]; branches: Branch[]; roles: { key: string; label: string }[] };

const field = "w-full rounded-xl border-2 border-ink bg-white px-3 py-2.5 text-sm font-semibold outline-none focus:ring-4 focus:ring-forest/20";
const card = "rounded-2xl border-2 border-ink bg-white p-4";

/** Owners and managers: invite people, choose what each can do and where, turn access off, reset passwords, and add branches. */
export default function Team() {
  const me = useSession().user;
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState("");
  const [note, setNote] = useState("");
  const [inv, setInv] = useState({ name: "", email: "", role: "cashier", branch: "" });
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);
  const [pw, setPw] = useState<{ id: number; value: string } | null>(null);
  const [branchName, setBranchName] = useState("");

  const load = useCallback(async () => {
    const r = await fetch("/api/team");
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setErr(j.error ?? "Could not load your team."); return; }
    setErr(""); setD(j);
  }, []);
  useEffect(() => { const t = setTimeout(load, 0); return () => clearTimeout(t); }, [load]);

  async function call(url: string, method: string, body?: unknown, ok = "Saved.") {
    const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { play("error"); setErr(j.error ?? "That did not work."); setNote(""); return null; }
    play("pop"); setErr(""); setNote(ok); load();
    return j;
  }

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    const j = await call("/api/team/invitations", "POST", { name: inv.name || undefined, email: inv.email, role: inv.role, branch_id: inv.branch ? Number(inv.branch) : null }, "Invitation created.");
    if (j) { setLink(j.link); setCopied(false); setInv({ ...inv, name: "", email: "" }); }
  }
  async function copy() { try { await navigator.clipboard.writeText(link); setCopied(true); play("pop"); } catch { setErr("Could not copy. Select the link and copy it by hand."); } }

  const branchName_ = (id: number | null) => (id ? d?.branches.find((b) => b.id === id)?.name ?? "Branch" : "All branches");
  const mayEdit = (m: Member) => m.role !== "owner" && m.email !== me.email && !(m.role === "manager" && me.role !== "owner");

  return (
    <div className="p-4 sm:p-7">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Staff</h1>
      <p className="mt-1 max-w-xl text-sm font-medium text-ink/75">The people who use the system, what each one can do, and which branch they work at.</p>
      <p className="mt-1 max-w-2xl text-sm font-medium text-ink/75">Invite people, choose what each person can do and where, and turn access off. A change signs that person out everywhere, so it takes effect at once.</p>

      {err && <p role="alert" className="mt-4 flex items-center gap-2 text-sm font-bold text-red-700"><AlertCircle size={16} /> {err}</p>}
      {note && !err && <p role="status" className="mt-4 flex items-center gap-2 text-sm font-bold text-forest"><Check size={16} /> {note}</p>}

      <section className={`${card} mt-5`}>
        <h2 className="flex items-center gap-2 font-extrabold"><MailPlus size={17} /> Invite someone</h2>
        <form onSubmit={invite} className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <Input className={field} placeholder="Name (optional)" aria-label="Name" value={inv.name} onChange={(e) => setInv({ ...inv, name: e.target.value })} />
          <Input className={field} type="email" required placeholder="Email" aria-label="Email" value={inv.email} onChange={(e) => setInv({ ...inv, email: e.target.value })} />
          <select className={field} aria-label="Role" value={inv.role} onChange={(e) => setInv({ ...inv, role: e.target.value })}>
            {d?.roles.filter((r) => r.key !== "manager" || me.role === "owner").map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
          </select>
          <select className={field} aria-label="Branch" value={inv.branch} onChange={(e) => setInv({ ...inv, branch: e.target.value })}>
            <option value="">All branches</option>
            {d?.branches.filter((b) => b.is_active).map((b) => <option key={b.id} value={b.id}>{b.name} only</option>)}
          </select>
          <Button size="sm" className="sm:col-span-2 xl:col-span-4 xl:w-fit">Create invitation</Button>
        </form>
        {link && (
          <div className="mt-4 rounded-xl border-2 border-dashed border-ink/40 bg-cream p-3">
            <p className="text-xs font-bold text-ink/75">Send this link to them. It works once and expires in 7 days. It is shown only now.</p>
            <div className="mt-2 flex items-center gap-2">
              <input readOnly value={link} aria-label="Invitation link" onFocus={(e) => e.currentTarget.select()} className="w-full min-w-0 rounded-lg border-2 border-ink bg-white px-2 py-1.5 font-mono text-xs" />
              <Button variant="outline" size="sm" type="button" onClick={copy} className="shrink-0"><Copy size={14} /> {copied ? "Copied" : "Copy"}</Button>
            </div>
          </div>
        )}
      </section>

      {!!d?.invitations.length && (
        <section className={`${card} mt-5`}>
          <h2 className="font-extrabold">Waiting to join</h2>
          <ul className="mt-2 divide-y-2 divide-dashed divide-ink/15">
            {d.invitations.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                <span className="min-w-0 flex-1"><b>{i.name || i.email}</b> <span className="text-ink/70">{i.name ? i.email : ""} · {roleLabel(i.role)} · {branchName_(i.branch_id)}</span></span>
                <span className="text-xs font-semibold text-ink/70">Expires {new Date(i.expires_at).toLocaleDateString()}</span>
                <Button variant="outline" size="sm" onClick={() => call(`/api/team/invitations/${i.id}`, "DELETE", undefined, "Invitation cancelled.")} className="!px-3 !text-[11px]"><X size={12} /> Cancel</Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {d?.staff.map((m) => (
          <article key={m.id} className={`${card} ${m.is_active ? "" : "opacity-60"}`}>
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="truncate font-extrabold">{m.name}{m.email === me.email && <span className="ml-1 text-xs font-bold text-ink/70">(you)</span>}</p>
                <p className="truncate text-xs font-semibold text-ink/70">{m.email}</p>
              </div>
              <span className={`rounded-full border-2 border-ink px-2 py-0.5 text-[11px] font-extrabold ${m.is_active ? "bg-sun/60" : "bg-blush"}`}>{m.is_active ? roleLabel(m.role) : "Off"}</span>
            </div>
            {mayEdit(m) ? (
              <div className="mt-3 space-y-2">
                <select className={field} aria-label={`Role for ${m.name}`} value={m.role} onChange={(e) => call(`/api/team/${m.id}`, "PUT", { role: e.target.value }, "Role changed. They were signed out.")}>
                  {d.roles.filter((r) => r.key !== "manager" || me.role === "owner").map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
                </select>
                <select className={field} aria-label={`Branch for ${m.name}`} value={m.branch_id ?? ""} onChange={(e) => call(`/api/team/${m.id}`, "PUT", { branch_id: e.target.value ? Number(e.target.value) : null }, "Branch changed. They were signed out.")}>
                  <option value="">All branches</option>
                  {d.branches.filter((b) => b.is_active || b.id === m.branch_id).map((b) => <option key={b.id} value={b.id}>{b.name} only</option>)}
                </select>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => call(`/api/team/${m.id}`, "PUT", { is_active: !m.is_active }, m.is_active ? "Access turned off." : "Access turned on.")} className="!px-3 !text-xs">{m.is_active ? "Turn off" : "Turn on"}</Button>
                  <Button variant="outline" size="sm" onClick={() => setPw(pw?.id === m.id ? null : { id: m.id, value: "" })} className="!px-3 !text-xs"><KeyRound size={13} /> New password</Button>
                </div>
                {pw?.id === m.id && (
                  <form className="flex gap-2" onSubmit={async (e) => { e.preventDefault(); if (await call(`/api/team/${m.id}/password`, "POST", { password: pw.value }, "Password changed. They were signed out.")) setPw(null); }}>
                    <Input className={field} type="text" autoComplete="off" minLength={8} required placeholder="At least 8 characters" aria-label={`New password for ${m.name}`} value={pw.value} onChange={(e) => setPw({ id: m.id, value: e.target.value })} />
                    <Button size="sm" className="shrink-0">Save</Button>
                  </form>
                )}
              </div>
            ) : (
              <p className="mt-3 text-xs font-semibold text-ink/70">{m.role === "owner" ? "The owner account is managed by the owner." : m.email === me.email ? "You cannot change your own access." : "Only the owner can change a manager."} · {branchName_(m.branch_id)}</p>
            )}
          </article>
        ))}
      </section>

      <section className={`${card} mt-5`}>
        <h2 className="font-extrabold">Branches</h2>
        <p className="mt-1 text-xs font-medium text-ink/70">Staff set to one branch see only that branch&apos;s orders and till. Menus, prices and settings are shared by every branch. Your plan sets how many branches you can have.</p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {d?.branches.map((b) => <li key={b.id} className="rounded-full border-2 border-ink bg-cream px-3 py-1 text-sm font-bold">{b.name}{b.is_default ? " · main" : ""}{b.is_active ? "" : " · off"}</li>)}
        </ul>
        <form className="mt-3 flex max-w-md gap-2" onSubmit={async (e) => { e.preventDefault(); if (await call("/api/branches", "POST", { name: branchName }, "Branch added.")) setBranchName(""); }}>
          <Input className={field} required placeholder="New branch name" aria-label="New branch name" value={branchName} onChange={(e) => setBranchName(e.target.value)} />
          <Button size="sm" className="shrink-0">Add</Button>
        </form>
      </section>
    </div>
  );
}
