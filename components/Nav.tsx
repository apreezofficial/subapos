"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import Logo from "./Logo";

const links = [
  ["Features", "/features"],
  ["Pricing", "/pricing"],
  ["How it works", "/how-it-works"],
  ["Contact", "/contact"],
];

/** Fixed, lightly blurred header. One solid button, plain text links. */
export default function Nav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  return (
    <>
      <header className={`fixed inset-x-0 top-0 z-50 border-b backdrop-blur-md transition-all duration-300 ${scrolled || open ? "border-ink/10 bg-white/85 shadow-[0_1px_12px_rgba(11,19,15,0.04)]" : "border-transparent bg-white/50"}`}>
        <nav aria-label="Main" className={`mx-auto flex max-w-6xl items-center justify-between gap-6 px-5 transition-[height] duration-300 md:px-10 ${scrolled || open ? "h-14" : "h-16"}`}>
          <Link href="/" aria-label="PastaPOS home"><Logo size={32} /></Link>
          <div className="hidden items-center gap-1 text-sm font-medium lg:flex">
            {links.map(([label, href]) => (
              <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className={`group relative rounded-full px-3.5 py-2 transition-colors hover:bg-ink/5 hover:text-ink ${path === href ? "text-ink" : "text-ink/60"}`}>
                {label}
                <span className={`absolute inset-x-3.5 bottom-1 h-0.5 origin-left rounded-full bg-forest transition-transform duration-300 ${path === href ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100"}`} />
              </Link>
            ))}
          </div>
          <div className="hidden items-center gap-5 lg:flex">
            <Link href="/dashboard" className="text-sm font-medium text-ink/60 transition-colors hover:text-ink">Log in</Link>
            <Link href="/setup" className="inline-flex h-10 items-center rounded-md bg-forest px-4 text-sm font-medium text-white transition-colors hover:bg-forest-deep">Get started</Link>
          </div>
          <button type="button" className="inline-flex h-10 w-10 items-center justify-center rounded-md hover:bg-ink/5 lg:hidden" onClick={() => setOpen((o) => !o)} aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} aria-controls="mobile-nav">
            {open ? <X size={19} /> : <Menu size={19} />}
          </button>
        </nav>
      </header>
      {open && (
        <nav id="mobile-nav" aria-label="Mobile" className="fixed inset-x-0 top-16 z-40 max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-ink/10 bg-white px-5 pb-5 pt-2 lg:hidden">
          <div className="mx-auto flex max-w-6xl flex-col">
            {links.map(([label, href]) => (
              <Link key={href} href={href} onClick={() => setOpen(false)} className={`py-3 text-base ${path === href ? "font-semibold text-ink" : "text-ink/70"}`}>{label}</Link>
            ))}
            <Link href="/dashboard" onClick={() => setOpen(false)} className="py-3 text-base text-ink/70">Log in</Link>
            <Link href="/setup" onClick={() => setOpen(false)} className="mt-3 inline-flex h-11 items-center justify-center rounded-md bg-forest text-base font-medium text-white">Get started</Link>
          </div>
        </nav>
      )}
    </>
  );
}
