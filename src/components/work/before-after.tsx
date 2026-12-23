"use client";
import { useState } from "react";
import { comparisons, type ComparisonId } from "@/lib/site";
import { Compare } from "./compare";

/** One large comparison with a picker for the job. */
export function BeforeAfter() {
  const [id, setId] = useState<ComparisonId>("patio");
  return (
    <div className="grid items-center gap-x-16 gap-y-6 lg:grid-cols-[1fr_1.35fr]">
      <div className="min-w-0">
        <h2>Before and after</h2>
        <p className="mt-4 max-w-[40ch] text-lg">Real Triton jobs. Drag the handle to see the difference.</p>
        <ul className="mt-6 grid grid-cols-2 gap-2.5 lg:mt-9 lg:grid-cols-1 lg:gap-3">
          {comparisons.map((c) => (
            <li key={c.id}>
              <button type="button" aria-pressed={id === c.id} onClick={() => setId(c.id)}
                className="font-display min-h-12 w-full rounded-2xl border-2 border-white/45 px-4 py-2 text-left text-[15px] leading-tight font-semibold transition-colors hover:border-white focus-visible:outline-white aria-pressed:border-white aria-pressed:bg-white aria-pressed:text-navy lg:min-h-[60px] lg:max-w-[340px] lg:px-6 lg:text-lg">
                {c.title}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <Compare key={id} id={id} sizes="(min-width: 1240px) 630px, (min-width: 1024px) 52vw, 92vw" className="aspect-[1/1.02] w-full lg:aspect-[1.08/1]" />
    </div>
  );
}
