"use client";
import { useState, type CSSProperties, type ReactNode } from "react";
import css from "./slabs.module.css";

/**
 * One paving slab: a native disclosure with a layer of grime laid over it.
 * Opening it washes the grime off, and it stays clean once washed.
 * Without JavaScript it still opens, closes and reads as normal.
 */
export function Slab({ ask, open, look, children }: { ask: string; open?: boolean; look: number; children: ReactNode }) {
  const [washed, setWashed] = useState(!!open);
  const title = "font-display text-[1.15rem] leading-snug font-bold [text-wrap:wrap] sm:text-[1.3rem]";
  return (
    <div className={`${css.slab} ${washed ? css.washed : ""}`} style={{ "--look": `${look * -137}px ${look * -91}px` } as CSSProperties}>
      <details open={open} onToggle={(e) => { if (e.currentTarget.open) setWashed(true); }}>
        <summary className={css.face}>
          <h3 className={`${title} text-navy`}>{ask}</h3>
          <svg viewBox="0 0 24 24" aria-hidden="true" className={css.chevron}><path d="m6 9 6 6 6-6" /></svg>
        </summary>
        <div className="px-5 pb-6 sm:px-6 sm:pb-7">{children}</div>
      </details>
      {/* The question again, as if someone had written it in the dirt with a clean jet. */}
      <div aria-hidden="true" className={css.dirt}>
        <span className={css.face}>
          <span className={title}>{ask}</span>
          <svg viewBox="0 0 24 24" className={css.drop}><path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11Z" /></svg>
        </span>
      </div>
      <div aria-hidden="true" className={css.jet}><i /><i /><i /><i /><i /></div>
    </div>
  );
}
