"use client";
/* eslint-disable @next/next/no-img-element */
import { useState } from "react";

/** A dish photo that never shows a broken-image icon: if the link fails or is empty, it shows the dish's first letter instead. */
export default function DishImage({ src, name, className = "" }: { src?: string | null; name: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return <div aria-hidden className={`flex items-center justify-center bg-butter text-2xl font-semibold text-ink/25 ${className}`}>{name.slice(0, 1).toUpperCase()}</div>;
  }
  return <img src={src} alt={name} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} className={className} />;
}
