import type { CSSProperties } from "react";
import { copy, site } from "@/lib/site";
import { SendArrow } from "./phone-preview";
import css from "./quote.module.css";

const drops = Array.from({ length: 12 }, (_, i) => ({ "--a": `${i * 30 + (i % 3) * 7}deg`, "--r": `${[74, 52, 88, 60][i % 4]}px`, "--d": `${(i % 4) * 45}ms` }) as CSSProperties);

/** The last nudge. The site can open an app but can't press send, so it says so. */
export function Finish({ title, children }: { title: string; children: string }) {
  return (
    <div className={`${css.finish} relative mt-5 overflow-hidden rounded-card bg-navy p-5 text-white shadow-lift`}>
      <svg aria-hidden="true" viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full">
        <path d="M0 150c70-30 130-30 200 0s130 30 200 0v50H0Z" fill="#0e6cab" opacity=".55" /><path d="M0 172c70-24 130-24 200 0s130 24 200 0v28H0Z" fill="#3890c0" opacity=".4" />
      </svg>
      <svg aria-hidden="true" viewBox="310 10 90 90" className="absolute top-2 right-2 size-[90px]">
        {[[366, 34, 1], [334, 66, .6], [380, 88, .5]].map(([x, y, s], i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${s})`}><path className={css.glint} style={{ "--d": `${i * 0.25}s` } as CSSProperties} d="M0-14Q2-2 14 0 2 2 0 14-2 2-14 0-2-2 0-14Z" fill="#fff" /></g>
        ))}
      </svg>
      <div className="relative">
        <div className="flex items-center gap-5">
          <span aria-hidden="true" className="relative m-1 size-14 shrink-0">
            {drops.map((d, i) => <span key={i} className={css.drop} style={d} />)}
            <span className={`${css.pulse} absolute inset-0 grid place-items-center rounded-full bg-white text-blue`}><SendArrow className="size-8" /></span>
          </span>
          <p className="font-display text-[1.4rem] leading-tight font-bold">{title}</p>
        </div>
        <p className="mt-4 [overflow-wrap:anywhere]">{children} {copy.contact.response}</p>
        <p className="mt-2 text-[16px]">Nothing opened? Copy the message, or call <a href={site.phoneHref} className="inline-block py-1 font-medium underline underline-offset-4">{site.phone}</a>.</p>
      </div>
    </div>
  );
}
