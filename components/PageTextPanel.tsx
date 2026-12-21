"use client";
import { useEffect, useState } from "react";
import { Check, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { api } from "@/lib/api";
import { useSession } from "@/components/SessionProvider";
import { play } from "@/lib/sounds";

type Form = { about: string; highlights: string; address: string; map: string; visit: string; gameTitle: string; gameText: string; gameSound: boolean };

/** The words customers read on your page: About us, Visit us, and the Spin-to-win invitation. Written in plain language. */
export default function PageTextPanel() {
  const slug = useSession().business.slug;
  const [f, setF] = useState<Form | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch(`/api/store/${slug}`).then((r) => r.json()).then((d) => {
      const s = d.store ?? {};
      setF({ about: s.about ?? "", highlights: (s.highlights ?? []).join("\n"), address: s.address ?? "", map: s.mapLink ?? "", visit: s.visitNote ?? "", gameTitle: s.gameTitle ?? "", gameText: s.gameText ?? "", gameSound: s.gameSound !== false });
    });
  }, [slug]);

  if (!f) return <Card className="p-5"><p className="text-sm font-medium text-ink/70">Loading your page words…</p></Card>;
  const set = (k: keyof Form) => (v: string | boolean) => setF({ ...f, [k]: v } as Form);

  async function save() {
    setBusy(true); setMsg(null);
    const r = await api("/api/x/page-text", "PUT", {
      about_text: f!.about || null,
      highlights: f!.highlights.split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 6),
      address: f!.address || null, map_link: f!.map || null, visit_note: f!.visit || null,
      game_title: f!.gameTitle || null, game_text: f!.gameText || null, game_sound: f!.gameSound,
    });
    setBusy(false);
    if (r.ok) { play("success"); setMsg({ ok: true, text: "Saved. Customers see the new words now." }); } else { play("error"); setMsg({ ok: false, text: r.error }); }
  }

  return (
    <Card className="gap-5 p-5">
      <div>
        <p className="text-base font-extrabold">Your page words</p>
        <p className="text-sm font-medium text-ink/70">Write these in your own words. Leave a box empty and that part is hidden from customers.</p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="pt-about" className="font-bold">About your restaurant</Label>
        <p className="text-xs text-ink/60">Tell people who you are: where the food comes from, how long you have been open, what makes you special.</p>
        <Textarea id="pt-about" rows={5} value={f.about} maxLength={1500} onChange={(e) => set("about")(e.target.value)} placeholder="e.g. We have cooked jollof and fried plantain for our neighbours since 2019. Everything is made fresh every morning." />
      </div>

      <div className="space-y-2">
        <Label htmlFor="pt-high" className="font-bold">Short reasons to come (one per line, up to 6)</Label>
        <Textarea id="pt-high" rows={4} value={f.highlights} onChange={(e) => set("highlights")(e.target.value)} placeholder={"Fresh every morning\nFree parking\nFamily friendly"} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="pt-addr" className="font-bold">Your address</Label>
          <Input id="pt-addr" value={f.address} onChange={(e) => set("address")(e.target.value)} placeholder="e.g. 12 Oxford Street, Osu" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="pt-map" className="font-bold">Map link (optional)</Label>
          <p className="text-xs text-ink/60">Open Google Maps, find your place, press Share, and paste the link here.</p>
          <Input id="pt-map" type="url" value={f.map} onChange={(e) => set("map")(e.target.value)} placeholder="https://maps.google.com/..." />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="pt-visit" className="font-bold">Good to know when visiting (optional)</Label>
        <Textarea id="pt-visit" rows={2} value={f.visit} onChange={(e) => set("visit")(e.target.value)} placeholder="e.g. Enter from the side gate. Parking is behind the shop." />
      </div>

      <div className="space-y-3 rounded-2xl border border-ink/10 p-4">
        <p className="font-extrabold">Spin-to-win game words</p>
        <div className="space-y-2">
          <Label htmlFor="pt-gt" className="font-bold">Game title</Label>
          <Input id="pt-gt" value={f.gameTitle} onChange={(e) => set("gameTitle")(e.target.value)} placeholder="Spin and win" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="pt-gx" className="font-bold">Invitation under the title</Label>
          <Input id="pt-gx" value={f.gameText} onChange={(e) => set("gameText")(e.target.value)} placeholder="Spin after your order for a surprise." />
        </div>
        <label className="flex items-center gap-3 text-sm font-bold">
          <Switch checked={f.gameSound} onCheckedChange={(v) => set("gameSound")(v)} /> Play sounds while the wheel spins
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={save} disabled={busy}>{busy ? "Saving…" : "Save my page words"}</Button>
        {msg && <p role="status" className={`flex items-center gap-1.5 text-sm font-bold ${msg.ok ? "text-forest" : "text-red-700"}`}>{msg.ok ? <Check size={15} /> : <AlertCircle size={15} />} {msg.text}</p>}
      </div>
    </Card>
  );
}
