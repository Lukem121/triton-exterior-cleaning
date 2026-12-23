"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { site } from "@/lib/site";
import { Icon } from "./icons";

/** Call and quote buttons within thumb reach on phones. The contact page has its own. */
export function MobileBar() {
  if (usePathname().startsWith("/contact")) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-2 gap-3 bg-white/95 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_-1px_0_rgb(16_56_96/.12)] backdrop-blur md:hidden">
      <a href={site.phoneHref} className="btn btn-light !shadow-[inset_0_0_0_2px_var(--color-navy)]"><Icon name="Phone" /> Call</a>
      <Link href="/contact/" className="btn">Free Quote</Link>
    </div>
  );
}
