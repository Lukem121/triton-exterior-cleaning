"use client";
import type { PointerEvent, ReactNode } from "react";

/** Leans its contents gently toward a mouse pointer. Still on touch screens and with reduced motion. */
export function Tilt({ children, className = "", max = 7 }: { children: ReactNode; className?: string; max?: number }) {
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = e.currentTarget.getBoundingClientRect();
    const inner = e.currentTarget.firstElementChild as HTMLElement;
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    inner.style.transform = `rotateY(${x * max}deg) rotateX(${-y * max}deg)`;
  };
  const leave = (e: PointerEvent<HTMLDivElement>) => {
    (e.currentTarget.firstElementChild as HTMLElement).style.transform = "";
  };
  return (
    <div onPointerMove={move} onPointerLeave={leave} className={`[perspective:1100px] ${className}`}>
      <div className="relative transition-transform duration-300 ease-out [transform-style:preserve-3d]">{children}</div>
    </div>
  );
}
