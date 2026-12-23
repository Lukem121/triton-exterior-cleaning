"use client";
import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { DOORS, DRIVES, TIMES, WALLS, saveLook, useLook, useSeason, type Look } from "./look";

/** Little pictures of each choice, drawn in CSS. */
const PICTURES: Record<string, CSSProperties> = {
  brick: { background: "linear-gradient(#cdb8a2 1.5px,transparent 0) 0 0/100% 8px,linear-gradient(90deg,#cdb8a2 1.5px,transparent 0) 0 0/15px 16px,linear-gradient(90deg,#cdb8a2 1.5px,transparent 0) 7px 8px/15px 16px,#9b4a38" },
  render: { background: "radial-gradient(circle at 30% 25%,#fdf3d9,#ecd8a8)" },
  timber: { background: "linear-gradient(45deg,transparent 45%,#211c19 0 55%,transparent 0) 19px 17px/14px 20px no-repeat,linear-gradient(90deg,transparent 7px,#211c19 0 10px,transparent 0 17px,#211c19 0 20px,transparent 0 27px,#211c19 0 30px,transparent 0),linear-gradient(transparent 14px,#211c19 0 18px,transparent 0),#fff" },
  block: { background: "linear-gradient(45deg,#e3cfae55 1.5px,transparent 0) 0 0/8px 8px,linear-gradient(-45deg,#e3cfae88 1.5px,transparent 0) 0 0/16px 16px,linear-gradient(135deg,#a8543d,#7c372f)" },
  tarmac: { background: "radial-gradient(#6b7076 .8px,transparent 1px) 0 0/5px 5px,radial-gradient(#17191c .8px,transparent 1px) 2px 3px/5px 5px,#3f4348" },
  concrete: { background: "linear-gradient(90deg,transparent 16px,#8d877a 0 18px,transparent 0),linear-gradient(transparent 20px,#8d877a 0 22px,transparent 0),#c9c4b8" },
  day: { background: "radial-gradient(circle at 62% 36%,#fff6c9 0 5.5px,#ffdf6b 6px 7.5px,transparent 8px),linear-gradient(#4aa8e6,#b9e2fa)" },
  evening: { background: "radial-gradient(circle at 50% 74%,#fff0c0 0 7px,transparent 8px),linear-gradient(#4a4a86,#c9617a 55%,#ff9a4d)" },
  night: { background: "radial-gradient(circle at 70% 26%,#16305c 0 6px,transparent 6.5px),radial-gradient(circle at 60% 34%,#f4f1dc 0 7px,transparent 7.5px),radial-gradient(circle at 26% 28%,#fff 0 1px,transparent 1.5px),radial-gradient(circle at 32% 66%,#fff 0 1px,transparent 1.5px),radial-gradient(circle at 72% 72%,#fff 0 .8px,transparent 1.3px),#16305c" },
  ...Object.fromEntries(DOORS.map((d) => [d.id, { background: `linear-gradient(115deg,transparent 30%,rgb(255 255 255/.28) 42%,transparent 54%),${d.hex}` }])),
};

const ROWS = [
  { key: "walls", label: "Walls", options: WALLS },
  { key: "drive", label: "Driveway", options: DRIVES },
  { key: "door", label: "Front door", options: DOORS },
  { key: "time", label: "Time of day", options: TIMES },
] as const;

/** "Make it look like yours": a button on the scene, and the choices it opens. */
export function LookPanel() {
  const look = useLook(), season = useSeason(), id = useId();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null), panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    addEventListener("keydown", onKey);
    // On a phone the choices sit along the bottom of the screen: bring the house clear of them
    const scene = button.current!.parentElement!.getBoundingClientRect(), top = panel.current!.getBoundingClientRect().top;
    const behavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    if (getComputedStyle(panel.current!).position !== "fixed") panel.current!.scrollIntoView({ block: "nearest", behavior });
    else {
      const by = scene.bottom > top ? scene.bottom - top : scene.top < 72 ? scene.top - 76 : 0;
      if (by) scrollBy({ top: Math.min(by, Math.max(0, scene.top - 76) || by), behavior });
    }
    return () => removeEventListener("keydown", onKey);
  }, [open]);

  const close = () => { setOpen(false); button.current?.focus(); };

  return (
    <>
      <button ref={button} type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}
        className="font-display absolute bottom-0 left-(--gutter) z-20 flex min-h-11 items-center gap-2 rounded-full bg-white py-1.5 pr-4 pl-2.5 text-[14px] font-semibold text-navy shadow-[0_8px_20px_-6px_rgb(4_20_40/.6)] transition-transform hover:bg-foam focus-visible:outline-white active:translate-y-px sm:bottom-3 lg:left-6 sm:text-[15px]">
        <span aria-hidden="true" className="flex -space-x-2.5">
          {[look.walls, look.drive, look.door].map((k, i) => <span key={i} className="size-6 rounded-full border-2 border-white" style={PICTURES[k]} />)}
        </span>
        Make it look like yours
      </button>
      <div ref={panel} id={id} role="group" aria-label="Make it look like yours" hidden={!open}
        className="fixed inset-x-0 bottom-0 z-[45] rounded-t-[20px] bg-white px-4 pt-2 pb-[max(10px,env(safe-area-inset-bottom))] text-ink shadow-[0_-12px_40px_-8px_rgb(4_20_40/.5)] [animation:look-up_.28s_cubic-bezier(.2,.9,.3,1)] sm:absolute sm:inset-x-auto sm:top-[calc(100%-56px)] sm:right-(--gutter) sm:bottom-auto sm:left-(--gutter) sm:scroll-mb-4 max-md:scroll-mb-24 lg:top-auto lg:bottom-3 sm:rounded-[20px] sm:px-5 sm:py-3 lg:right-auto lg:left-6 lg:w-[min(664px,calc(100%-48px))]">
        <style>{"@keyframes look-up{from{transform:translateY(24px);opacity:0}}"}</style>
        <div className="flex min-h-11 items-center justify-between gap-3">
          <p className="font-display text-[16px] font-bold text-navy">Make it look like yours</p>
          <div className="-mr-2 flex items-center gap-1">
            {season && (
              <label className="font-display flex min-h-11 cursor-pointer items-center gap-2 px-2 text-[14px] font-semibold text-navy">
                Snow
                <input type="checkbox" role="switch" checked={look.snow} onChange={(e) => saveLook({ snow: e.target.checked })} className="peer sr-only" />
                <span aria-hidden="true" className="relative h-[26px] w-[46px] rounded-full bg-muted/70 transition-colors after:absolute after:top-[3px] after:left-[3px] after:size-5 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-blue peer-checked:after:translate-x-5 peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-triton" />
              </label>
            )}
            <button type="button" onClick={close} className="font-display min-h-11 px-2 text-[14px] font-semibold text-blue underline decoration-2 underline-offset-4 hover:text-navy">Done</button>
          </div>
        </div>
        <div className="grid sm:grid-cols-2 sm:gap-x-6">
          {ROWS.map((r) => (
            <fieldset key={r.key} className="grid min-w-0 grid-cols-[1fr_auto] items-center">
              <legend className="sr-only">{r.label}</legend>
              <p aria-hidden="true" className="min-w-0 leading-tight">
                <span className="font-display block whitespace-nowrap text-[14px] font-semibold text-navy">{r.label}</span>
                <span className="block text-[13px] text-muted">{r.options.find((o) => o.id === look[r.key])!.name}</span>
              </p>
              <div className="flex">
                {r.options.map((o) => (
                  <label key={o.id} title={o.name} className="relative grid size-11 cursor-pointer touch-manipulation place-items-center">
                    <input type="radio" name={`${id}-${r.key}`} value={o.id} checked={look[r.key] === o.id} aria-label={o.name}
                      onChange={() => saveLook({ [r.key]: o.id } as Partial<Look>)} className="peer sr-only" />
                    <span aria-hidden="true" style={PICTURES[o.id]}
                      className="size-[34px] rounded-full shadow-[inset_0_0_0_1px_rgb(16_56_96/.25)] transition-transform duration-150 hover:scale-105 peer-checked:scale-[.88] peer-checked:outline-3 peer-checked:outline-offset-3 peer-checked:outline-blue peer-focus-visible:ring-4 peer-focus-visible:ring-triton/60 peer-focus-visible:ring-offset-6" />
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
      </div>
    </>
  );
}
