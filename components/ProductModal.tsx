"use client";
import { useState } from "react";
import { Check, Minus, Plus, X, Flame, Egg, Wheat, Banana } from "lucide-react";
import type { MenuItem } from "@/lib/db";
import { ghs } from "@/lib/cart";
import { play } from "@/lib/sounds";

const extraIcon: Record<string, typeof Flame> = { Pepper: Flame, "Fried Egg": Egg, "Extra Rice": Wheat, Plantain: Banana };

/** Product detail modal inspired by the Dribbble POS shot: image left, details + additions right. */
export default function ProductModal({
  item, extras, onClose, onAdd, onAddLine, brand = "#0c513f",
}: {
  item: MenuItem; extras: MenuItem[]; onClose: () => void; onAdd?: (ids: string[]) => void;
  /** Structured add: keeps extras attached to the dish (used by the POS terminal). */
  onAddLine?: (itemId: string, qty: number, extras: string[]) => void; brand?: string;
}) {
  const [qty, setQty] = useState(1);
  const [picked, setPicked] = useState<string[]>([]);
  const toggle = (id: string) => { play("toggle"); setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id])); };
  const extrasTotal = extras.filter((e) => picked.includes(e.id)).reduce((s, e) => s + e.price, 0);
  const total = (item.price + extrasTotal) * qty;

  const [first, ...rest] = item.name.split(" ");
  const add = () => {
    if (onAddLine) onAddLine(item.id, qty, picked);
    else {
      const ids: string[] = [];
      for (let i = 0; i < qty; i++) ids.push(item.id, ...picked);
      onAdd?.(ids);
    }
    play("add");
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/60 p-0 backdrop-blur-sm sm:items-center sm:p-6" onClick={onClose}>
      <div className="pop relative grid max-h-[92vh] w-full max-w-4xl overflow-hidden rounded-t-[2rem] bg-white sm:rounded-[2rem] md:grid-cols-2" onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} aria-label="Close" className="absolute right-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 transition hover:rotate-90 md:bg-neutral-100">
          <X size={18} />
        </button>
        <div className="relative h-56 md:h-auto md:p-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={item.image} alt={item.name} className="h-full w-full object-cover md:rounded-3xl" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-6 md:inset-x-6 md:bottom-6 md:rounded-b-3xl">
            <p className="font-serif text-3xl italic leading-tight text-white">{item.name}</p>
            <p className="mt-1 text-sm font-semibold text-white/80">{ghs(item.price)}</p>
          </div>
        </div>
        <div className="flex max-h-[60vh] flex-col overflow-y-auto p-6 md:max-h-none md:p-8">
          <h2 className="pr-10 text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">
            {first} <span className="relative inline-block font-medium">{rest.join(" ") || ""}
              <svg className="absolute -inset-x-2 -inset-y-1 h-[calc(100%+.5rem)] w-[calc(100%+1rem)]" viewBox="0 0 200 50" preserveAspectRatio="none" fill="none">
                <ellipse className="draw" cx="100" cy="25" rx="96" ry="21" stroke="#9bc53d" strokeWidth="2.5" />
              </svg>
            </span>
          </h2>
          <p className="mt-2 text-lg font-bold" style={{ color: brand }}>{ghs(item.price)}</p>
          <p className="mt-3 text-sm font-medium leading-relaxed text-ink/70">{item.description}</p>

          {extras.length > 0 && (
            <>
              <p className="mb-2 mt-5 text-sm font-bold text-ink/60">Additions:</p>
              <div className="grid grid-cols-4 gap-2">
                {extras.map((e) => {
                  const Icon = extraIcon[e.name] ?? Plus;
                  const on = picked.includes(e.id);
                  return (
                    <button key={e.id} data-sound="off" onClick={() => toggle(e.id)} className="text-left">
                      <span className={`relative flex aspect-square items-center justify-center rounded-2xl transition ${on ? "text-white" : "bg-neutral-100 text-ink"}`} style={on ? { background: brand } : {}}>
                        <Icon size={24} />
                        {on && <span className="pop absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-ink text-[10px] text-white"><Check size={11} strokeWidth={3} /></span>}
                      </span>
                      <span className="mt-1 block text-[11px] font-bold leading-tight">{e.name}</span>
                      <span className="text-[11px] text-ink/50">+{ghs(e.price)}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          <div className="mt-auto pt-6">
            <div className="flex items-center justify-between rounded-full bg-neutral-100 p-1.5">
              <button data-sound="off" onClick={() => { play("tick"); setQty((q) => Math.max(1, q - 1)); }} className="flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-sm transition active:scale-90"><Minus size={16} /></button>
              <span key={qty} className="pop font-extrabold">{qty}</span>
              <button data-sound="off" onClick={() => { play("tick"); setQty((q) => q + 1); }} className="flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-sm transition active:scale-90"><Plus size={16} /></button>
            </div>
            <button data-sound="off" onClick={add} className="mt-3 w-full rounded-full bg-ink py-4 font-bold text-white transition hover:-translate-y-0.5 hover:shadow-xl active:translate-y-0">
              Add to order · {ghs(total)}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
