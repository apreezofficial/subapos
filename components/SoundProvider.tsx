"use client";
import { useEffect } from "react";
import { play, unlock, type SoundName } from "@/lib/sounds";

/** Global button sounds. Any button, link, summary or form control makes a click. `data-sound="off"` silences it, `data-sound="pop"` picks another sound. */
export default function SoundProvider() {
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      unlock();
      const target = e.target as HTMLElement | null;
      const el = target?.closest<HTMLElement>('button, a[href], summary, [role="button"], label, select, input[type="checkbox"], input[type="radio"]');
      if (!el || (el as HTMLButtonElement).disabled) return;
      const tagged = el.closest<HTMLElement>("[data-sound]")?.dataset.sound;
      if (tagged === "off") return;
      play((tagged as SoundName) || "click");
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, []);
  return null;
}
