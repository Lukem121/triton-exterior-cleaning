"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { copy, quoteHref, reviews, services, site, type ServiceId } from "@/lib/site";
import { HouseCanvas } from "./house-canvas";
import { useLook, useSeason } from "./look";
import { LookPanel } from "./look-panel";

const WASH_DELAY = 600;

/** The sky behind the house. White text stays readable on all of it. */
const SKY = {
  evening: "bg-[linear-gradient(#27477f,#5d477f_45%,#8c4668_75%,#a24a4d)]",
  night: "bg-[radial-gradient(1.4px_1.4px_at_12%_9%,#fff,transparent),radial-gradient(1px_1px_at_27%_22%,#fff,transparent),radial-gradient(1.3px_1.3px_at_46%_7%,#fff,transparent),radial-gradient(1px_1px_at_58%_16%,#fff,transparent),radial-gradient(1.6px_1.6px_at_71%_6%,#fff,transparent),radial-gradient(1px_1px_at_83%_19%,#fff,transparent),radial-gradient(1.4px_1.4px_at_94%_10%,#fff,transparent),radial-gradient(1px_1px_at_52%_31%,#fff,transparent),radial-gradient(1.2px_1.2px_at_96%_38%,#fff,transparent),linear-gradient(#06142b,#0c2a52_60%,#143a68)]",
} as const;

/** Hero with the 3D house: pick a part, watch it get washed, add it to a quote. */
export function HouseExperience({ title, line }: { title: string; line: string }) {
  const [selected, setSelected] = useState<ServiceId | null>(null);
  const [washed, setWashed] = useState<ReadonlySet<ServiceId>>(new Set());
  const [jobs, setJobs] = useState<ReadonlySet<ServiceId>>(new Set());
  const [live, setLive] = useState(false);
  const look = useLook(), season = useSeason();
  const scene = useRef<HTMLDivElement>(null);
  const chips = useRef<HTMLUListElement>(null);
  const touched = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const wash = (id: ServiceId) => setWashed((w) => (w.has(id) ? w : new Set(w).add(id)));

  const select = (id: ServiceId | null) => {
    touched.current = true;
    clearTimeout(timer.current);
    setSelected(id);
    if (!id) return;
    timer.current = setTimeout(() => wash(id), WASH_DELAY);
    // Bring the chip into view sideways only: never move the page under the reader.
    const list = chips.current;
    const chip = list?.querySelector<HTMLElement>(`[data-id="${id}"]`);
    if (list && chip) list.scrollTo({ left: chip.offsetLeft - (list.clientWidth - chip.offsetWidth) / 2, behavior: "smooth" });
  };

  const toggleJob = (id: ServiceId) => setJobs((j) => {
    const next = new Set(j);
    if (!next.delete(id)) next.add(id);
    return next;
  });

  // Shows what tapping does: washes the driveway once, unless the visitor got there first.
  useEffect(() => {
    if (!scene.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let demo: ReturnType<typeof setTimeout>;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      demo = setTimeout(() => { if (!touched.current) wash("pressure-washing"); }, 2200);
    }, { threshold: 0.6 });
    io.observe(scene.current);
    return () => { io.disconnect(); clearTimeout(demo); };
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  const current = services.find((s) => s.id === selected);

  const quote = (
    <Link href={quoteHref(jobs)} className="btn !min-h-[46px] !px-5 !py-2 whitespace-nowrap">
      {jobs.size === 0 ? "Get a Quote" : `Get a quote for ${jobs.size} ${jobs.size === 1 ? "job" : "jobs"}`} <Icon name="Arrow" />
    </Link>
  );

  return (
    <div className="relative mx-auto grid max-w-[1560px] [--gutter:max(20px,4vw)] min-[1240px]:[--gutter:max(4vw,calc((100vw-1240px)/2+4vw-max(0px,(100vw-1560px)/2)))] grid-cols-[minmax(0,1fr)] lg:min-h-[min(820px,calc(100svh-72px))] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:grid-rows-[auto_1fr]">
      {/* Carries on under the wave below */}
      {(["evening", "night"] as const).map((t) => (
        <div key={t} aria-hidden="true" className={`pointer-events-none absolute top-0 -bottom-[clamp(36px,7vw,110px)] left-1/2 w-screen -translate-x-1/2 transition-opacity duration-1000 ${SKY[t]} ${look.time === t ? "" : "opacity-0"}`} />
      ))}
      <div className="relative px-(--gutter) pt-7 lg:pt-9 lg:pr-0">
        <h1 className="max-w-[17ch] lg:text-[clamp(2.2rem,1rem+2.3vw,3.1rem)]">{title}</h1>
        <p className="mt-3 max-w-[52ch] text-[16px] sm:mt-4 sm:text-[18px]">{line}</p>
      </div>

      <div ref={scene} className="relative mt-1 h-[min(91vw,390px)] sm:h-[520px] lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:h-auto">
        <HouseCanvas selected={selected} washed={washed} onSelect={select} look={look} snow={season && look.snow} onLive={setLive}
          // Close up, the scene fills its box: fade the edges into the blue instead of cutting them off
          className={`absolute inset-0 ${selected ? "[mask-image:linear-gradient(transparent,#000_32px,#000_calc(100%-32px),transparent)] lg:[mask-image:linear-gradient(to_right,transparent_12px,#000_110px)]" : ""}`} />
        {live && <LookPanel />}
      </div>

      <div className="relative min-w-0 pb-10 lg:pb-14 lg:pl-(--gutter)">
        <p id="house-hint" className="font-display px-(--gutter) pt-2 font-semibold lg:px-0 lg:pt-4">Tap the part that needs cleaning</p>
        <ul ref={chips} aria-labelledby="house-hint"
          className="relative flex snap-x scroll-px-(--gutter) gap-2.5 overflow-x-auto px-(--gutter) py-3 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible lg:px-0">
          {services.map((s) => (
            <li key={s.id} data-id={s.id} className="flex-none snap-start">
              <button type="button" aria-pressed={selected === s.id} onClick={() => select(s.id)}
                className="font-display flex min-h-[46px] items-center gap-2 rounded-full border-2 border-white/55 px-[18px] text-[15px] font-semibold transition-colors hover:border-white hover:bg-white/10 focus-visible:outline-white aria-pressed:border-white aria-pressed:bg-white aria-pressed:text-navy">
                {s.short}
                {jobs.has(s.id) && <><Icon name="Check" className="size-4" /><span className="sr-only">(in your quote)</span></>}
              </button>
            </li>
          ))}
        </ul>

        <div className="mt-1 px-(--gutter) lg:px-0">
          <div className="grid rounded-[20px] bg-white text-ink shadow-[0_30px_50px_-24px_rgb(6_30_56/.75)]">
            {/* Every service's text, unseen, holds the card at the tallest one's height so nothing jumps. */}
            {services.map((s) => (
              <div key={s.id} aria-hidden="true" className="invisible p-5 [grid-area:1/1] sm:p-6">
                <p className="font-display min-h-7 pr-28 text-[1.4rem] leading-[1.08] font-extrabold italic">{s.title}</p>
                <p className="mt-2 text-[16px]">{s.text}</p>
                <div className="mt-4 h-[104px] sm:h-[46px]" />
              </div>
            ))}
            <div aria-live="polite" className="flex flex-col p-5 [grid-area:1/1] sm:p-6">
              {current ? (
                <>
                  <div className="flex items-start justify-between gap-4">
                    <h2 className="text-[1.4rem] text-navy">{current.title}</h2>
                    <button type="button" onClick={() => select(null)} className="font-display -my-2 min-h-11 flex-none text-[15px] font-semibold text-blue underline decoration-2 underline-offset-4 hover:text-navy">
                      Whole house
                    </button>
                  </div>
                  <p className="mt-2 text-[16px]">{current.text}</p>
                  <div className="mt-auto flex flex-col gap-3 pt-4 sm:flex-row">
                    <button type="button" aria-pressed={jobs.has(current.id)} onClick={() => toggleJob(current.id)}
                      className={`btn !min-h-[46px] !px-5 !py-2 whitespace-nowrap ${jobs.has(current.id) ? "btn-light !shadow-[inset_0_0_0_2px_var(--color-navy)]" : ""}`}>
                      {jobs.has(current.id) ? <><Icon name="Check" /> Added</> : "Add to my quote"}
                    </button>
                    {jobs.size > 0 && quote}
                  </div>
                </>
              ) : (
                <>
                  <h2 className="mt-auto text-[1.4rem] text-navy">Request a Free Quote</h2>
                  <p className="mt-2 text-[16px]">{copy.contact.response}</p>
                  <a href={reviews.href} className="mt-1 self-start py-1 text-[16px] font-semibold text-blue underline underline-offset-4 hover:text-navy">{reviews.score}: {reviews.count}</a>
                  <div className="mb-auto flex flex-col gap-3 pt-5 sm:flex-row">
                    {quote}
                    <a href={site.phoneHref} className="btn btn-light !min-h-[46px] !px-5 !py-2 whitespace-nowrap !shadow-[inset_0_0_0_2px_var(--color-navy)]"><Icon name="Phone" /> {site.phone}</a>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
