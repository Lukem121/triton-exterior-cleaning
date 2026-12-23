"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { nav, site } from "@/lib/site";
import { Icon } from "./icons";

export function Header() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); toggle.current?.focus(); }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [open]);

  const current = (href: string) => (path.replace(/\/?$/, "/") === href ? "page" as const : undefined);

  return (
    <header className="sticky top-0 z-50 bg-white/95 shadow-[0_1px_0_rgb(16_56_96/.1)] backdrop-blur">
      <div className="wrap flex h-[72px] items-center justify-between gap-4">
        <Link href="/" aria-label={`${site.name}, home`} onClick={() => setOpen(false)}>
          <Image src="/logo.webp" unoptimized alt="" width={640} height={500} className="h-[58px] w-auto" preload />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-8 md:flex">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} aria-current={current(n.href)}
              className="font-display py-3 font-medium text-navy decoration-triton decoration-[3px] underline-offset-8 hover:underline aria-[current]:underline">{n.label}</Link>
          ))}
          <a href={site.phoneHref} className="font-display flex items-center gap-2 py-3 font-semibold text-navy hover:text-blue">
            <Icon name="Phone" /> {site.phone}
          </a>
          <Link href="/contact/" className="btn !min-h-[46px]">Get a Quote</Link>
        </nav>
        <button ref={toggle} type="button" aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen(!open)}
          className="font-display flex h-12 items-center gap-3 rounded-full px-4 font-semibold text-navy md:hidden">
          {open ? "Close" : "Menu"}
          <span aria-hidden="true" className="relative block h-3 w-6">
            <span className={`absolute left-0 h-[3px] w-6 rounded bg-current transition-transform ${open ? "top-[5px] rotate-45" : "top-0"}`} />
            <span className={`absolute left-0 h-[3px] w-6 rounded bg-current transition-transform ${open ? "top-[5px] -rotate-45" : "top-[9px]"}`} />
          </span>
        </button>
      </div>
      <nav id="mobile-nav" aria-label="Mobile" hidden={!open} className="border-t border-navy/10 bg-white md:hidden">
        <ul className="wrap py-3">
          {[{ label: "Home", href: "/" }, ...nav].map((n) => (
            <li key={n.href}>
              <Link href={n.href} aria-current={current(n.href)} onClick={() => setOpen(false)}
                className="font-display block py-3 text-2xl font-bold text-navy aria-[current]:text-blue">{n.label}</Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
