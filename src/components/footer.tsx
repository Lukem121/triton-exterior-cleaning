import Image from "next/image";
import Link from "next/link";
import { nav, site } from "@/lib/site";
import { Icon } from "./icons";

export function Footer() {
  return (
    <footer className="bg-white pb-28 md:pb-0">
      <div className="wrap grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.2fr_1fr_1.4fr_auto]">
        <Image src="/logo.webp" unoptimized alt={site.name} width={640} height={500} className="h-28 w-auto" />
        <ul>
          {[{ label: "Home", href: "/" }, ...nav].map((n) => (
            <li key={n.href}><Link href={n.href} className="inline-block py-1.5 font-medium text-navy hover:underline">{n.label}</Link></li>
          ))}
        </ul>
        <address className="not-italic">
          <p className="py-1.5">{site.location}</p>
          <a href={site.phoneHref} className="block py-1.5 font-medium text-navy hover:underline">{site.phone}</a>
          <a href={`mailto:${site.email}`} className="block py-1.5 font-medium text-navy [overflow-wrap:anywhere] hover:underline">{site.email}</a>
        </address>
        <div>
          <ul className="flex gap-3">
            {site.socials.map((s) => (
              <li key={s.name}>
                <a href={s.href} aria-label={`Triton on ${s.name}`} className="grid size-12 place-items-center rounded-full bg-foam text-navy transition-colors hover:bg-navy hover:text-white">
                  <Icon name={s.name} className="size-6" />
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[15px] text-muted">{site.handle}</p>
        </div>
      </div>
      <p className="wrap border-t border-navy/10 py-6 text-[15px] text-muted">Copyright © {new Date().getFullYear()} {site.name}</p>
    </footer>
  );
}
