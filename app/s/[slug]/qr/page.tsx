"use client";
import { use, useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Printer } from "lucide-react";

export default function QrMenu({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const [origin, setOrigin] = useState("");
  const [table, setTable] = useState(4);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- origin only exists in the browser
  useEffect(() => setOrigin(window.location.origin), []);
  const url = `${origin}/s/${slug}?table=${table}`;

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-sky p-6 print:bg-white">
      <div className="drift absolute -left-16 top-10 h-60 w-60 rounded-full bg-tangerine print:hidden" />
      <div className="drift absolute -right-10 bottom-10 h-52 w-52 rounded-full bg-[#c4f23a] print:hidden" style={{ animationDelay: "-4s" }} />
      <div className="nb nb-shadow pop relative w-full max-w-sm bg-cream p-8 text-center">
        <p className="text-xs font-extrabold uppercase tracking-widest text-tangerine">{slug.replaceAll("-", " ")}</p>
        <h1 className="mb-5 mt-1 text-3xl font-extrabold tracking-tight">Scan for the menu</h1>
        <div className="mx-auto w-fit rounded-3xl border-2 border-ink bg-white p-4">{origin && <QRCodeSVG value={url} size={210} />}</div>
        <p className="mt-5 inline-block rounded-full border-2 border-ink bg-sun px-4 py-1.5 text-sm font-extrabold">Table {table} · Order here</p>
        <p className="mt-3 break-all text-[11px] font-medium text-ink/45">{url}</p>
      </div>
      <div className="relative mt-6 flex items-center gap-3 print:hidden">
        <label className="flex items-center gap-2 rounded-full border-2 border-ink bg-white px-4 py-2 text-sm font-bold">Table
          <input type="number" min={1} value={table} onChange={(e) => setTable(+e.target.value || 1)} className="w-14 bg-transparent text-center outline-none" />
        </label>
        <button onClick={() => window.print()} className="btn btn-ink"><Printer size={16} /> Print</button>
      </div>
    </div>
  );
}
