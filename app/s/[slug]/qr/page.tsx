"use client";
import { use, useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";

export default function QrMenu({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const [origin, setOrigin] = useState("");
  const [table, setTable] = useState(4);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- origin only exists in the browser
  useEffect(() => setOrigin(window.location.origin), []);
  const url = `${origin}/s/${slug}?table=${table}`;

  return (
    <div className="min-h-screen bg-[#f1ece6] p-6 text-center print:bg-white">
      <div className="mx-auto max-w-sm rounded-2xl border-4 border-black bg-[#fbf3e0] p-6 shadow-[6px_6px_0_#000]">
        <p className="text-xs font-bold text-orange-600">{slug.replaceAll("-", " ").toUpperCase()}</p>
        <h1 className="mb-4 text-2xl font-extrabold">Scan for the menu</h1>
        {origin && <QRCodeSVG value={url} size={220} className="mx-auto" />}
        <p className="mt-4 break-all text-[11px] text-neutral-600">{url}</p>
      </div>
      <div className="mt-6 flex items-center justify-center gap-3 print:hidden">
        <label className="text-sm">Table
          <input type="number" min={1} value={table} onChange={(e) => setTable(+e.target.value || 1)} className="ml-2 w-16 rounded border px-2 py-1" />
        </label>
        <button onClick={() => window.print()} className="rounded-full bg-black px-4 py-2 text-sm font-bold text-white">Print</button>
      </div>
    </div>
  );
}
