"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { mapBox, towns, type Town } from "@/lib/shropshire";
import flat from "./map.svg";
import type { Answer } from "./postcode";
import type { MapScene } from "./scene/map-scene";

type Yes = Extract<Answer, { kind: "yes" }>;
export type MapCanvasProps = {
  /** The place to drive to. A new object starts a new drive; null goes back to the whole county. */
  target: Yes | null;
  onTown: (town: Town) => void;
};

const left = (x: number) => `${((x - mapBox[0]) / mapBox[2]) * 100}%`;
const top = (y: number) => `${((y - mapBox[1]) / mapBox[3]) * 100}%`;
const tag = "font-display rounded-full px-2.5 py-0.5 text-[13px] leading-5 font-semibold whitespace-nowrap shadow-[0_2px_6px_rgb(10_39_71/.3)]";

/** Too close to Telford for a name tag on the flat map. They keep their dots. */
const crowded = new Set(["Shifnal", "Ironbridge"]);

/** Shropshire in 3D, or as a flat map without WebGL or when less motion is asked for. */
export function MapCanvas({ target, onTown }: MapCanvasProps) {
  const host = useRef<HTMLDivElement>(null);
  const labels = useRef(new Map<string, HTMLElement>());
  const scene = useRef<MapScene | null>(null);
  const latest = useRef({ target, onTown });
  const [state, setState] = useState<"flat" | "live">("flat");
  const [away, setAway] = useState(false);

  useEffect(() => {
    const changed = latest.current.target !== target;
    latest.current = { target, onTown };
    if (!changed) return;
    if (target) scene.current?.go(target.spot, target.town);
    else scene.current?.home(true);
  }, [target, onTown]);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let off = false;
    const fail = () => {
      if (off) return;
      setState("flat");
      scene.current?.dispose();
      scene.current = null;
    };
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      import("./scene/map-scene").then(({ MapScene }) => {
        if (off) return;
        scene.current = new MapScene(host.current!, {
          labels: labels.current,
          onReady: () => {
            setState("live");
            const t = latest.current.target;
            if (t) scene.current?.go(t.spot, t.town);
          },
          onFail: fail,
          onTown: (t) => latest.current.onTown(t),
          onAway: setAway,
        });
      }).catch(fail);
    }, { rootMargin: "500px" });
    io.observe(host.current!);
    return () => {
      off = true;
      io.disconnect();
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  const live = state === "live", van = target?.spot.at ?? [towns[0].at[0] + 200, towns[0].at[1] + 420];
  return (
    <div className="relative size-full">
      <div ref={host} className={`absolute inset-0 overflow-hidden ${live ? "[mask-composite:intersect] [mask-image:linear-gradient(transparent,#000_28px,#000_calc(100%-28px),transparent),linear-gradient(to_right,transparent,#000_20px,#000_calc(100%-20px),transparent)] sm:[mask-image:linear-gradient(transparent,#000_48px,#000_calc(100%-48px),transparent),linear-gradient(to_right,transparent,#000_56px,#000_calc(100%-56px),transparent)]" : ""}`} role="img" aria-label="Map of Shropshire showing the hills, main roads, towns and the River Severn, with Triton’s van">
        {/* Flat map: also what shows while the model loads */}
        <div aria-hidden="true" className={`absolute inset-0 grid place-items-center transition-[opacity,visibility] [container-type:size] ${live ? "pointer-events-none invisible opacity-0 delay-400 duration-300" : ""}`}>
          <div className="relative" style={{ aspectRatio: `${mapBox[2]} / ${mapBox[3]}`, width: `min(100cqw, ${(mapBox[2] / mapBox[3]) * 100}cqh)` }}
            onClick={(e) => {
              const b = e.currentTarget.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
              const near = towns.map((t) => ({ t, d: Math.hypot(((t.at[0] - mapBox[0]) / mapBox[2]) * b.width - x, ((t.at[1] - mapBox[1]) / mapBox[3]) * b.height - y) })).sort((p, q) => p.d - q.d)[0];
              if (near.d < 40) onTown(near.t);
            }}>
            <Image src={flat} alt="" unoptimized loading="lazy" className="size-full" />
            {towns.map((t) => (
              <span key={t.name} className={`absolute cursor-pointer ${t.rank > 1 && target?.town !== t ? "hidden sm:block" : ""} ${t.rank > 2 && target?.town !== t ? "sm:hidden lg:block" : ""}`} style={{ left: left(t.at[0]), top: top(t.at[1]) }}>
                <span className="absolute size-3 -translate-1/2 rounded-full border-[3px] border-navy bg-white" />
                <span hidden={crowded.has(t.name) && target?.town !== t} className={`absolute bottom-2.5 -translate-x-1/2 ${tag} ${target?.town === t ? "z-10 bg-blue text-white" : "bg-white text-navy"}`}>{t.name}</span>
              </span>
            ))}
            {target && !target.town && (
              <span className="absolute z-10" style={{ left: left(target.spot.at[0]), top: top(target.spot.at[1]) }}><span className={`absolute bottom-3 -translate-x-1/2 ${tag} bg-blue text-white`}>{target.name}</span></span>
            )}
            <span className="absolute z-10 transition-[left,top] duration-1000 ease-in-out" style={{ left: left(van[0]), top: top(van[1]) }}>
              <svg viewBox="0 0 64 34" className="absolute w-13 -translate-x-1/2 translate-y-1 drop-shadow-[0_3px_3px_rgb(10_39_71/.4)]">
                <path d="M3 26V8q0-4 4-4h31q4 0 7 3l8 8 6 2q3 1 3 5v4Z" fill="#fff" stroke="#103860" strokeWidth="2" strokeLinejoin="round" />
                <path d="M37 7h2q2 0 4 2l6 7H37Z" fill="#1c3d5a" />
                <path d="M4 22q10-10 20-5t18 7H4Z" fill="#35a3e3" />
                <circle cx="15" cy="27" r="5" fill="#1b2630" /><circle cx="15" cy="27" r="2" fill="#cfd8de" /><circle cx="50" cy="27" r="5" fill="#1b2630" /><circle cx="50" cy="27" r="2" fill="#cfd8de" />
              </svg>
            </span>
          </div>
        </div>
        {/* Name tags over the model */}
        <div aria-hidden="true" className={`pointer-events-none absolute inset-0 transition-opacity delay-300 duration-700 ${live ? "" : "opacity-0"}`}>
          {[...towns.map((t) => t.name), "dest"].map((name) => (
            <span key={name} style={{ visibility: "hidden" }}
              ref={(el) => { if (el) labels.current.set(name, el); else labels.current.delete(name); }}
              className={`absolute top-0 left-0 ${tag} ${name === "dest" || target?.town?.name === name ? "bg-blue text-white" : name === "Shrewsbury" ? "bg-navy text-white" : "bg-white text-navy"}`}>
              {name === "dest" ? target?.name ?? "" : name}
            </span>
          ))}
        </div>
      </div>
      {live && away && (
        <button type="button" onClick={() => scene.current?.home()}
          className="font-display absolute top-2 right-2 z-10 min-h-11 rounded-full bg-white px-4 text-[15px] font-semibold text-blue shadow-lift hover:text-navy">
          Whole map
        </button>
      )}
    </div>
  );
}
