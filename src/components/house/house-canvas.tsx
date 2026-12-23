"use client";
import { useEffect, useRef, useState } from "react";
import { services, type ServiceId } from "@/lib/site";
import type { Look } from "./look";
import type { HouseScene } from "./scene/house-scene";

export type HouseCanvasProps = {
  /** Part being shown: the camera moves to it. null = whole house. */
  selected: ServiceId | null;
  /** Parts already washed. Adding an id plays its washing animation. */
  washed: ReadonlySet<ServiceId>;
  /** A part (or its marker) was tapped. */
  onSelect: (id: ServiceId) => void;
  look: Look;
  /** Christmas decorations on. */
  snow: boolean;
  /** Told once the 3D is up, and if it ever stops. */
  onLive?: (live: boolean) => void;
  className?: string;
};

/** The 3D house. Fills its parent, transparent background. */
export function HouseCanvas({ selected, washed, onSelect, look, snow, onLive, className = "" }: HouseCanvasProps) {
  const host = useRef<HTMLDivElement>(null);
  const markers = useRef(new Map<ServiceId, HTMLElement>());
  const scene = useRef<HouseScene | null>(null);
  const latest = useRef({ selected, washed, onSelect, look, snow, onLive });
  const [state, setState] = useState<"loading" | "live" | "failed">("loading");

  useEffect(() => {
    latest.current = { selected, washed, onSelect, look, snow, onLive };
    scene.current?.setSelected(selected);
    scene.current?.setWashed(washed);
    scene.current?.setLook(look, snow);
  }, [selected, washed, onSelect, look, snow, onLive]);

  useEffect(() => {
    let off = false;
    const fail = () => {
      if (off) return;
      setState("failed");
      latest.current.onLive?.(false);
      scene.current?.dispose();
      scene.current = null;
    };
    import("./scene/house-scene")
      .then(({ HouseScene }) => {
        if (off) return;
        scene.current = new HouseScene(host.current!, {
          selected: latest.current.selected,
          washed: latest.current.washed,
          look: latest.current.look,
          snow: latest.current.snow,
          markers: markers.current,
          reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
          onSelect: (id) => latest.current.onSelect(id),
          onReady: () => { setState("live"); latest.current.onLive?.(true); },
          onFail: fail,
        });
      })
      .catch(fail);
    return () => {
      off = true;
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  // Posters are chosen by the shape of the box, matching the two camera framings
  const poster = `absolute inset-0 bg-contain bg-center bg-no-repeat ${state === "live" ? "invisible" : ""}`;
  // Stands in for the light of a time picked on an earlier visit
  const dim = look.time === "night" ? "brightness-[.42] saturate-[.8]" : look.time === "evening" ? "brightness-75 sepia-[.3]" : "";
  return (
    <div ref={host} className={`overflow-hidden [container-type:size] ${/\b(absolute|fixed|sticky)\b/.test(className) ? "" : "relative size-full"} ${className}`}>
      <div role="img" aria-label="A 3D model of a house with a driveway, patio and conservatory, and Triton’s van and cleaner outside" className={`absolute inset-0 ${dim}`}>
        <div className={`${poster} ${state === "failed" ? "bg-[url(/house-poster-van.webp)]" : "bg-[url(/house-poster.webp)]"} [@container(max-aspect-ratio:11/10)]:hidden`} />
        <div className={`${poster} ${state === "failed" ? "bg-[url(/house-poster-tall-van.webp)]" : "bg-[url(/house-poster-tall.webp)]"} [@container(min-aspect-ratio:11/10)]:hidden`} />
      </div>
      {state !== "failed" && services.map((s) => (
        <button
          key={s.id}
          type="button"
          aria-label={s.short}
          onClick={() => onSelect(s.id)}
          ref={(el) => {
            if (el) markers.current.set(s.id, el);
            else markers.current.delete(s.id);
          }}
          style={{ visibility: "hidden" }}
          className="group absolute top-0 left-0 z-10 grid size-11 touch-pan-y place-items-center rounded-full"
        >
          <span className={`grid size-7 place-items-center rounded-full border-[3px] border-white shadow-[0_3px_10px_rgb(4_20_40/.45)] transition-transform group-hover:scale-125 ${washed.has(s.id) ? "bg-white text-blue" : "bg-blue text-white"}`}>
            <svg viewBox="0 0 12 12" aria-hidden="true" className="size-3 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]">
              <path d={washed.has(s.id) ? "m2 6.4 2.7 2.7L10 3.4" : "M6 1.8v8.4M1.8 6h8.4"} />
            </svg>
          </span>
        </button>
      ))}
    </div>
  );
}
