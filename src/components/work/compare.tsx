"use client";
import { useState } from "react";
import { Photo } from "@/components/photo";
import { comparisons, type ComparisonId } from "@/lib/site";

/** Drag to wipe between two photos of the same job. A native slider underneath, so it works by touch, mouse and keyboard. */
export function Compare({ id, sizes, className = "" }: { id: ComparisonId; sizes: string; className?: string }) {
  const [at, setAt] = useState(50);
  const { title, alt } = comparisons.find((c) => c.id === id)!;
  const img = "absolute inset-0 h-full w-full object-cover select-none";
  const tag = "font-display pointer-events-none absolute bottom-4 rounded-full px-4 py-1.5 text-[15px] font-semibold transition-opacity";
  return (
    <div className={`relative overflow-hidden rounded-[20px] bg-foam shadow-lift has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-triton ${className}`}>
      <Photo name={`ba-${id}-after`} alt={`After: ${alt}, clean`} sizes={sizes} className={img} />
      <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - at}% 0 0)` }}>
        <Photo name={`ba-${id}-before`} alt={`Before: ${alt}, dirty`} sizes={sizes} className={img} />
      </div>
      <span className={`${tag} left-4 bg-deep text-white ${at < 22 ? "opacity-0" : ""}`}>Before</span>
      <span className={`${tag} right-4 bg-white text-navy ${at > 78 ? "opacity-0" : ""}`}>After</span>
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 w-1 -translate-x-1/2 bg-white shadow-[0_0_12px_rgb(4_20_40/.5)]" style={{ left: `${at}%` }}>
        <span className="absolute top-1/2 left-1/2 grid size-14 -translate-1/2 place-items-center rounded-full bg-white text-blue shadow-[inset_0_-3px_0_rgb(16_56_96/.14),0_8px_20px_rgb(4_20_40/.4)]">
          <svg viewBox="0 0 24 24" className="size-7 fill-none stroke-current stroke-[2.5] [stroke-linecap:round] [stroke-linejoin:round]"><path d="m8 7-5 5 5 5M16 7l5 5-5 5" /></svg>
        </span>
      </div>
      <input type="range" min={0} max={100} value={at} onChange={(e) => setAt(+e.target.value)}
        aria-label={`${title}: slide between before and after`} aria-valuetext={`${at}% before`}
        className="absolute inset-0 m-0 h-full w-full cursor-ew-resize touch-pan-y opacity-0" />
    </div>
  );
}
