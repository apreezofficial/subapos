"use client";
import { useEffect } from "react";

/** Gentle scroll snap for long pages: sections with `snap-start` settle at the top, without trapping the scroll. */
export default function SnapScroll() {
  useEffect(() => {
    const el = document.documentElement;
    el.style.scrollSnapType = "y proximity";
    el.style.scrollPaddingTop = "4rem";
    return () => { el.style.scrollSnapType = ""; el.style.scrollPaddingTop = ""; };
  }, []);
  return null;
}
