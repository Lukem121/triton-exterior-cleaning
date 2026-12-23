import Link from "next/link";
import { site } from "@/lib/site";
import { Icon } from "./icons";
import { Wave } from "./wave";

/** Closing call to action, shared by every page except Contact. */
export function Cta({ title }: { title: string }) {
  return (
    <section className="bg-navy text-white">
      <Wave className="-mt-px text-navy fill-white" flip />
      <div className="wrap flex flex-col items-start gap-8 pt-8 pb-20 lg:flex-row lg:items-center lg:justify-between">
        <h2 className="max-w-[18ch]">{title}</h2>
        <div className="flex flex-wrap gap-4">
          <Link href="/contact/" className="btn btn-light">Request a Free Quote <Icon name="Arrow" /></Link>
          <a href={site.phoneHref} className="btn"><Icon name="Phone" /> {site.phone}</a>
        </div>
      </div>
    </section>
  );
}
