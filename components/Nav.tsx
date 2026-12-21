"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import Logo from "./Logo";
import SoundToggle from "./SoundToggle";

const links = [
  ["Features", "/features"],
  ["Storefront", "/storefront"],
  ["Pricing", "/pricing"],
  ["How it works", "/how-it-works"],
  ["Security", "/security"],
  ["FAQ", "/faq"],
  ["Contact", "/contact"],
];

export default function Nav() {
  const path = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [open, setOpen] = useState(false);
  const isHome = path === "/";

  // Home: always visible. Other pages: hide while scrolling down, reveal as soon as you scroll up.
  useEffect(() => {
    let last = window.scrollY;
    const on = () => {
      const y = window.scrollY;
      setScrolled(y > 20);
      if (!isHome) setHidden(y > last && y > 90);
      last = y;
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, [isHome]);
  const away = hidden && !isHome && !open;

  return (
    <header className={`fixed inset-x-0 top-0 z-50 flex justify-center px-3 pt-3 transition-transform duration-300 ease-out sm:px-4 sm:pt-4 ${away ? "-translate-y-[140%]" : "translate-y-0"}`}>
      <nav className={`flex w-full max-w-5xl items-center justify-between rounded-full border-2 border-ink bg-white px-2.5 py-2 transition-all duration-300 ${scrolled ? "shadow-[4px_4px_0_#0b130f]" : ""}`}>
        <Link href="/" className="pl-1"><Logo size={34} /></Link>
        <div className="hidden items-center gap-1 md:flex">
          {links.map(([l, h]) => (
            <Link key={l} href={h} className={`rounded-full px-4 py-2 text-sm font-semibold transition hover:bg-butter ${path === h ? "bg-butter" : ""}`}>{l}</Link>
          ))}
        </div>
        <div className="hidden items-center gap-2 md:flex">
          <SoundToggle className="!h-9 !w-9 !border-transparent hover:!bg-butter" />
          <Link href="/dashboard" className="rounded-full px-4 py-2 text-sm font-semibold hover:bg-butter">Log in</Link>
          <Link href="/setup" className="btn btn-green btn-sm">Get started</Link>
        </div>
        <button className="rounded-full p-2 md:hidden" onClick={() => setOpen((o) => !o)} aria-label="Menu" aria-expanded={open}>
          {open ? <X /> : <Menu />}
        </button>
      </nav>
      {open && (
        <div className="pop absolute left-3 right-3 top-[68px] rounded-3xl border-2 border-ink bg-white p-3 shadow-[5px_5px_0_#0b130f] sm:left-4 sm:right-4 md:hidden">
          {links.map(([l, h]) => (
            <Link key={l} href={h} onClick={() => setOpen(false)} className={`block rounded-2xl px-4 py-3 font-semibold hover:bg-butter ${path === h ? "bg-butter" : ""}`}>{l}</Link>
          ))}
          <Link href="/dashboard" onClick={() => setOpen(false)} className="block rounded-2xl px-4 py-3 font-semibold hover:bg-butter">Log in</Link>
          <div className="flex items-center justify-between rounded-2xl px-4 py-2 font-semibold">Sounds <SoundToggle /></div>
          <Link href="/setup" onClick={() => setOpen(false)} className="btn btn-green mt-2 w-full">Get started</Link>
        </div>
      )}
    </header>
  );
}
