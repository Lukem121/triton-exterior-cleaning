import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { Wave } from "@/components/wave";
import { nav } from "@/lib/site";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <section className="bg-foam">
      <div className="wrap grid items-center gap-10 pt-16 pb-10 md:grid-cols-2">
        <div>
          <h1 className="text-navy">This page has been washed away</h1>
          <p className="mt-5 text-lg">The link may be old or mistyped. Try one of these instead.</p>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link href="/" className="btn">Go to the homepage <Icon name="Arrow" /></Link>
            {nav.map((n) => <Link key={n.href} href={n.href} className="font-display py-3 font-semibold text-navy underline decoration-triton decoration-2 underline-offset-4">{n.label}</Link>)}
          </div>
        </div>
        <Image src="/triton.webp" unoptimized alt="" width={900} height={520} className="h-auto w-full" />
      </div>
      <Wave className="relative top-px fill-white" />
    </section>
  );
}
