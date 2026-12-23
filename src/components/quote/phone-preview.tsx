"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { site } from "@/lib/site";
import type { Shot } from "./photos";
import css from "./quote.module.css";

/** Types the changed part of the text into place. Shows it straight away for reduced motion. */
function useTyped(target: string) {
  const [shown, setShown] = useState(target);
  const now = useRef(target);
  useEffect(() => {
    const from = now.current;
    if (from === target) return;
    let a = 0;
    while (a < from.length && a < target.length && from[a] === target[a]) a++;
    let z = 0;
    while (z < from.length - a && z < target.length - a && from[from.length - 1 - z] === target[target.length - 1 - z]) z++;
    const head = target.slice(0, a), fresh = target.slice(a, target.length - z), tail = target.slice(target.length - z);
    const time = fresh.length < 4 || matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : Math.min(700, 120 + fresh.length * 14);
    const start = performance.now();
    let frame = 0;
    const tick = (t: number) => {
      const k = time ? Math.min(1, Math.max(0, t - start) / time) : 1;
      now.current = head + fresh.slice(0, Math.ceil(fresh.length * k)) + tail;
      setShown(now.current);
      if (k < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    // Frames stop in a hidden tab, and the text on show must never be a half-written one.
    const settle = setTimeout(() => { now.current = target; setShown(target); }, time + 150);
    return () => { cancelAnimationFrame(frame); clearTimeout(settle); };
  }, [target]);
  return shown;
}

export function PhonePreview({ message, shots, short }: { message: string; shots: Shot[]; /** Leaves room for an extra button below. */ short?: boolean }) {
  const shown = useTyped(message);
  const screen = useRef<HTMLDivElement>(null);
  const before = useRef(message);

  // On wide screens the thread scrolls inside the phone, so bring each change into view there.
  useEffect(() => {
    const box = screen.current, old = before.current;
    before.current = message;
    if (!box || old === message || box.scrollHeight <= box.clientHeight) return;
    let a = 0;
    while (a < old.length && old[a] === message[a]) a++;
    box.scrollTo({ top: (a / Math.max(1, message.length)) * box.scrollHeight - box.clientHeight / 2, behavior: "smooth" });
  }, [message]);

  return (
    <div className={`${css.stage} px-2 py-1`}>
      <div className={`${css.phone} mx-auto w-full max-w-[372px] rounded-[44px] p-[11px]`}>
        <div className="overflow-hidden rounded-[34px] bg-white">
          <div className="relative flex items-center gap-3 bg-foam px-5 pt-8 pb-3">
            <span aria-hidden="true" className="absolute top-2.5 left-1/2 h-[18px] w-20 -translate-x-1/2 rounded-full bg-deep" />
            <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-full bg-white shadow-[0_0_0_2px_rgb(16_56_96/.12)]"><Image src="/logo.webp" unoptimized alt="" width={640} height={500} className="h-8 w-auto" /></span>
            <p className="leading-tight"><span className="font-display block font-semibold text-navy">Triton</span><span className="text-[14px] text-muted">{site.phone}</span></p>
          </div>
          <div ref={screen} className={`flex flex-col px-4 pt-4 pb-3 ${short ? "lg:h-[clamp(210px,calc(100dvh-630px),340px)]" : "lg:h-[clamp(210px,calc(100dvh-570px),340px)]"} lg:overflow-y-auto lg:overscroll-contain lg:[scrollbar-width:thin]`}>
            <p className="mx-auto mb-4 rounded-full bg-foam px-3 py-0.5 text-[14px] text-muted">Not sent yet</p>
            <div className="mt-auto ml-auto max-w-[95%]">
              {shots.length > 0 && (
                <div className={`mb-1.5 ml-auto grid gap-1 overflow-hidden rounded-[18px] ${shots.length > 1 ? "grid-cols-2" : "w-1/2"}`}>
                  {shots.map((s) => (
                    // eslint-disable-next-line @next/next/no-img-element -- a local preview, nothing to optimise
                    <img key={s.id} src={s.url} alt="" className={`${css.shot} aspect-[4/3] w-full object-cover ${shots.length === 3 ? "first:col-span-2 first:aspect-[2/1]" : ""}`} />
                  ))}
                </div>
              )}
              <p id="quote-message" key={message.split("\n").length} className={`${css.tap} rounded-[20px] rounded-br-md bg-blue px-4 py-3 text-[16px] leading-normal [overflow-wrap:anywhere] whitespace-pre-wrap text-white`}>{shown}</p>
            </div>
          </div>
          <div aria-hidden="true" className="flex items-center gap-2 px-4 pt-1 pb-5">
            <span className="h-9 flex-1 rounded-full shadow-[inset_0_0_0_2px_rgb(16_56_96/.15)]" />
            <span className="grid size-9 place-items-center rounded-full bg-navy/15 text-white"><SendArrow className="size-5" /></span>
          </div>
        </div>
      </div>
    </div>
  );
}

export const SendArrow = ({ className }: { className: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={`fill-none stroke-current stroke-[3] [stroke-linecap:round] [stroke-linejoin:round] ${className}`}><path d="M12 19V5M6 11l6-6 6 6" /></svg>
);
