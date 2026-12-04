import { Plus } from "lucide-react";

const dishes = [
  ["Assorted Meat Noodles", "GH₵160", "photo-1569718212165-3a8278d5f624"],
  ["1/4 Grilled Chicken", "GH₵82", "photo-1598103442097-8b74394b95c6"],
  ["Jollof & Chicken", "GH₵120", "photo-1604329760661-e71dc83f8f26"],
  ["Beef Waakye", "GH₵70", "photo-1547592180-85f173990554"],
];

/** Pure-CSS tablet showing the POS terminal. Used in the landing hero. */
export default function PosMockup() {
  return (
    <div className="relative mx-auto w-full max-w-[640px] rounded-[1.8rem] border-[3px] border-ink bg-night p-2.5 shadow-[6px_6px_0_#0b130f] sm:rounded-[2.2rem] sm:p-3 sm:shadow-[10px_10px_0_#0b130f]">
      <div className="overflow-hidden rounded-[1.6rem] bg-cream">
        <div className="flex items-center gap-2 border-b-2 border-ink/10 bg-white px-4 py-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-tangerine" />
          <span className="h-2.5 w-2.5 rounded-full bg-sun" />
          <span className="h-2.5 w-2.5 rounded-full bg-leaf" />
          <span className="ml-3 text-xs font-bold text-ink/60">A Plus Restaurant · Terminal</span>
          <span className="ml-auto rounded-full bg-mint px-2.5 py-0.5 text-[10px] font-bold text-forest">● Live</span>
        </div>
        <div className="grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-2 p-2.5 sm:gap-3 sm:p-3">
          <div>
            <div className="mb-2 flex gap-1.5 text-[10px] font-bold">
              <span className="rounded-full bg-ink px-2.5 py-1 text-white">All</span>
              <span className="rounded-full bg-white px-2.5 py-1">Noodles</span>
              <span className="rounded-full bg-white px-2.5 py-1">Chicken</span>
              <span className="rounded-full bg-white px-2.5 py-1">Rice</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {dishes.map(([n, p, id], i) => (
                <div key={n} className="rounded-2xl border-2 border-ink bg-white p-1.5" style={{ animation: `rise .6s ${0.2 + i * 0.1}s both` }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`https://images.unsplash.com/${id}?auto=format&fit=crop&w=300&q=60`} alt="" className="h-20 w-full rounded-xl object-cover" />
                  <p className="mt-1.5 truncate px-1 text-[11px] font-bold">{n}</p>
                  <div className="flex items-center justify-between px-1 pb-0.5">
                    <span className="text-[11px] font-extrabold text-forest">{p}</span>
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-ink text-white"><Plus size={12} /></span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-2xl border-2 border-ink bg-white p-3">
            <p className="text-xs font-extrabold">Table 4 · Dine-in</p>
            <div className="mt-2 space-y-2 text-[10px] sm:text-[11px]">
              {[["2× Meat Noodles", "320"], ["1× Grilled Chicken", "82"], ["1× Waakye", "70"]].map(([a, b]) => (
                <div key={a} className="flex justify-between"><span>{a}</span><b>{b}</b></div>
              ))}
            </div>
            <div className="my-3 border-t-2 border-dashed border-ink/20" />
            <div className="flex justify-between gap-2 text-xs font-extrabold"><span>Total</span><span>GH₵472</span></div>
            <div className="mt-3 rounded-full bg-forest py-2 text-center text-[11px] font-bold text-white">Send to kitchen</div>
          </div>
        </div>
      </div>
    </div>
  );
}
