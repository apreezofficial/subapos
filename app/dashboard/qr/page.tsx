"use client";
import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Download, Minus, Plus, Printer } from "lucide-react";
import { useSession } from "@/components/SessionProvider";
import { Button } from "@/components/ui/button";


function Card({ url, table, size, token, slug }: { url: string; table: number; size: number; token?: string; slug: string }) {
  return (
    <div className="nb nb-shadow break-inside-avoid bg-cream p-5 text-center print:shadow-none">
      <p className="text-[10px] font-extrabold uppercase tracking-widest text-tangerine">{slug.replaceAll("-", " ")}</p>
      <h3 className="mb-3 mt-0.5 text-xl font-extrabold tracking-tight">Scan for the menu</h3>
      <div className="mx-auto w-fit rounded-2xl border-2 border-ink bg-white p-3">{token ? <QRCodeSVG value={`${url}?table=${table}&t=${token}`} size={size} /> : <div style={{ width: size, height: size }} className="animate-pulse rounded bg-ink/10" />}</div>
      <p className="mt-3 inline-block rounded-full border-2 border-ink bg-sun px-3 py-1 text-xs font-extrabold">Table {table} · Order here</p>
    </div>
  );
}

export default function QrPage() {
  const SLUG = useSession().business.slug;
  const [origin, setOrigin] = useState("");
  const [table, setTable] = useState(4);
  const [count, setCount] = useState(8);
  const [sheet, setSheet] = useState(false);
  const [tokens, setTokens] = useState<Record<string, string>>({});
  // eslint-disable-next-line react-hooks/set-state-in-effect -- origin only exists in the browser
  useEffect(() => setOrigin(window.location.origin), []);
  const url = `${origin}/s/${SLUG}`;
  // Table QR codes carry a server-signed token, so a customer cannot edit the URL to claim another table.
  useEffect(() => {
    fetch(`/api/qr/token?slug=${SLUG}&tables=${Math.max(count, table, 8)}`).then((r) => r.json()).then((d) => setTokens(d.tokens ?? {})).catch(() => {});
  }, [count, table, SLUG]);

  const download = () => {
    const svg = document.querySelector("#qr-single svg");
    if (!svg) return;
    const blob = new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `qr-table-${table}.svg`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const stepper = (v: number, set: (n: number) => void, min: number, max: number, label: string) => (
    <div className="flex items-center gap-1 rounded-full border-2 border-ink bg-white p-1">
      <button aria-label={`${label} down`} onClick={() => set(Math.max(min, v - 1))} className="flex h-7 w-7 items-center justify-center rounded-full bg-cream"><Minus size={13} /></button>
      <span className="w-8 text-center text-sm font-extrabold">{v}</span>
      <button aria-label={`${label} up`} onClick={() => set(Math.min(max, v + 1))} className="flex h-7 w-7 items-center justify-center rounded-full bg-sun"><Plus size={13} /></button>
    </div>
  );

  return (
    <div className="p-4 sm:p-7">
      <div className="print:hidden">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">QR codes</h1>
      <p className="mt-1 max-w-xl text-sm font-medium text-ink/75">Print a code for each table. Customers scan it to see the menu and order from their phone.</p>
        <p className="mt-1 max-w-xl text-sm font-medium text-ink/75">Print a QR code for every table. Guests scan it, browse your menu and order from their phone, and the order shows up with the table number on the kitchen screen.</p>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <div className="grid grid-cols-2 gap-1 rounded-2xl bg-white p-1 ring-2 ring-ink">
            {[["One table", false], ["Print sheet", true]].map(([l, v]) => (
              <button key={String(l)} onClick={() => setSheet(v as boolean)} className={`rounded-xl px-4 py-2 text-xs font-extrabold transition ${sheet === v ? "bg-ink text-white" : "text-ink/75"}`}>{l as string}</button>
            ))}
          </div>
          {sheet ? <label className="flex items-center gap-2 text-sm font-bold">Tables {stepper(count, setCount, 1, 60, "Tables")}</label> : <label className="flex items-center gap-2 text-sm font-bold">Table {stepper(table, setTable, 1, 99, "Table")}</label>}
          <Button size="sm" onClick={() => window.print()}><Printer size={15} /> Print</Button>
          {!sheet && <Button variant="outline" size="sm" onClick={download}><Download size={15} /> Download SVG</Button>}
        </div>
        <p className="mt-3 break-all text-xs font-medium text-ink/70">Each code links to {url || "…"} with a signed table token. It cannot be edited to another table.</p>
      </div>

      {origin && (sheet ? (
        <div className="mt-6 grid grid-cols-2 gap-5 sm:grid-cols-3 xl:grid-cols-4 print:mt-0 print:grid-cols-3">
          {Array.from({ length: count }, (_, i) => <Card key={i} url={url} table={i + 1} size={130} token={tokens[String(i + 1)]} slug={SLUG} />)}
        </div>
      ) : (
        <div id="qr-single" className="mx-auto mt-6 max-w-xs print:mt-0"><Card url={url} table={table} size={220} token={tokens[String(table)]} slug={SLUG} /></div>
      ))}
    </div>
  );
}
