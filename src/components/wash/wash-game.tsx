"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { Icon } from "@/components/icons";
import { Photo } from "@/components/photo";
import { Compare } from "@/components/work/compare";
import { comparisons, quoteHref, type ComparisonId } from "@/lib/site";
import type { Nozzle, WashEngine } from "./wash-engine";
import { washJobs } from "./wash-jobs";
import type { WashSound } from "./wash-sound";

const SIZES = "(min-width: 1240px) 780px, (min-width: 1024px) 62vw, 96vw";
/** On touch screens the water lands a little above the fingertip, so the finger never hides it. */
const REACH = 38;

const coarse = "(pointer: coarse)";
const calmQuery = "(prefers-reduced-motion: reduce)";
function useMedia(query: string) {
  return useSyncExternalStore(
    useCallback((change) => { const m = matchMedia(query); m.addEventListener("change", change); return () => m.removeEventListener("change", change); }, [query]),
    () => matchMedia(query).matches, () => false,
  );
}

const icons = {
  sound: "M4 9v6h4l5 4V5L8 9H4Zm12.5 3a4 4 0 0 0-2-3.46v6.92a4 4 0 0 0 2-3.46Zm-2-8.2v2.1a6.5 6.5 0 0 1 0 12.2v2.1a8.5 8.5 0 0 0 0-16.4Z",
  mute: "M4 9v6h4l5 4V5L8 9H4Zm17.4.9L20 8.5l-2.1 2.1-2.1-2.1-1.4 1.4 2.1 2.1-2.1 2.1 1.4 1.4 2.1-2.1 2.1 2.1 1.4-1.4-2.1-2.1 2.1-2.1Z",
  pen: "M4 17.2V20h2.8L17.6 9.2l-2.8-2.8L4 17.2ZM20 6.8a1 1 0 0 0 0-1.4L18.6 4a1 1 0 0 0-1.4 0l-1.3 1.3 2.8 2.8L20 6.8Z",
  save: "M11 4h2v8.2l2.6-2.6L17 11l-5 5-5-5 1.4-1.4 2.6 2.6V4ZM5 18h14v2H5v-2Z",
  again: "M12 5V2L7 6.5 12 11V7.5a5 5 0 1 1-5 5H4.5A7.5 7.5 0 1 0 12 5Z",
  spray: "M3 11h4v2H3v-2Zm6-1 11-6v3L9.6 11.2 9 10Zm0 1.2h11v1.6H9v-1.6Zm0 2.8.6-1.2L20 17v3L9 14Z",
};
const Glyph = ({ name }: { name: keyof typeof icons }) => <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="size-5 shrink-0"><path d={icons[name]} /></svg>;

const pill = "font-display flex min-h-11 items-center justify-center gap-2 rounded-full bg-deep/85 px-4 text-[15px] font-semibold text-white shadow-[0_4px_14px_rgb(4_20_40/.35)] transition-colors hover:bg-deep focus-visible:outline-white";
const Tool = ({ icon, children, onClick }: { icon: keyof typeof icons; children: ReactNode; onClick: () => void }) => (
  <button type="button" onClick={onClick}
    className="font-display flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full border-2 border-white/45 bg-navy px-3 whitespace-nowrap text-[15px] leading-tight font-semibold transition-colors hover:border-white hover:bg-white/10 focus-visible:outline-white sm:flex-none sm:px-5">
    <Glyph name={icon} /> {children}
  </button>
);

/** Wash Triton's real before photos with a pressure washer to uncover the real after photos. Sits on a navy band. */
export function WashGame() {
  const [id, setId] = useState<ComparisonId>("patio");
  const [mode, setMode] = useState<Nozzle>("wash");
  const [finished, setFinished] = useState(false);
  const [done, setDone] = useState<ReadonlySet<ComparisonId>>(new Set());
  /** Touch only: the picture takes over from page scrolling until this is false again. */
  const [armed, setArmed] = useState(false);
  const [started, setStarted] = useState(false);
  const [selfWash, setSelfWash] = useState(false);
  const [sound, setSound] = useState(false);
  const [peek, setPeek] = useState(false);
  const [ready, setReady] = useState(false);
  const [near, setNear] = useState(false);
  const [broken, setBroken] = useState(false);
  const [round, setRound] = useState(0);
  const touch = useMedia(coarse), calm = useMedia(calmQuery);

  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const meter = useRef<HTMLDivElement>(null);
  const number = useRef<HTMLSpanElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const engine = useRef<WashEngine | null>(null);
  const audio = useRef<WashSound | null>(null);
  const press = useRef<{ id: number; x: number; y: number; at: number; tap: boolean } | null>(null);
  const keys = useRef(new Set<string>());
  /** The attract stroke runs once, and never after the visitor has joined in. */
  const touched = useRef(false);
  const focusCard = useRef(false);
  const latest = useRef({ id, mode });
  const idle = useRef<ReturnType<typeof setTimeout>>(undefined);

  const job = washJobs[id], index = comparisons.findIndex((c) => c.id === id), { title, alt } = comparisons[index];
  const next = comparisons[(index + 1) % comparisons.length];

  useEffect(() => { latest.current = { id, mode }; }, [id, mode]);

  // Fetch the code and photos only when the section is close
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect(); } }, { rootMargin: "600px 0px" });
    io.observe(stage.current!);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!near || broken) return;
    let live = true, wash: WashEngine | undefined, demo: ReturnType<typeof setTimeout>;
    const watchers: { disconnect(): void }[] = [];
    let onScreen = false;
    const show = () => wash?.setShown(onScreen && !document.hidden);
    void (async () => {
      try {
        const { WashEngine } = await import("./wash-engine");
        if (!live || !host.current || !stage.current) return;
        const phone = matchMedia(coarse).matches || innerWidth < 768;
        wash = new WashEngine({
          host: host.current, phone, calm,
          // Spray flies out past the photo, but never past the edge of the screen
          spill: () => {
            const box = stage.current!.getBoundingClientRect(), side = Math.floor(Math.min(box.left, document.documentElement.clientWidth - box.right, 70));
            return [Math.max(0, side), innerWidth < 1024 ? 44 : 70, innerWidth < 1024 ? 64 : 90];
          },
          onProgress: (n) => {
            if (number.current) number.current.textContent = String(n);
            meter.current?.setAttribute("aria-valuenow", String(n));
            meter.current?.style.setProperty("--clean", `${n}%`);
          },
          onFinish: () => {
            const { id: now } = latest.current;
            setFinished(true); setArmed(false); setSelfWash(false);
            setDone((d) => new Set(d).add(now));
            const i = comparisons.findIndex((c) => c.id === now);
            void wash?.preload(comparisons[(i + 1) % comparisons.length].id).catch(() => {});
          },
          onLost: () => { if (round > 1) setBroken(true); else setRound((r) => r + 1); },
        });
        engine.current = wash;
        wash.sound = audio.current;
        wash.setNozzle(latest.current.mode);
        await wash.load(latest.current.id);
        if (!live) return;
        setReady(true); setFinished(false);
        const size = new ResizeObserver(() => { if (stage.current) wash?.resize(); });
        size.observe(stage.current); watchers.push(size);
        const io = new IntersectionObserver(([e]) => {
          onScreen = e.isIntersecting; show();
          if (e.intersectionRatio < 0.35) setArmed(false);
          clearTimeout(demo);
          if (e.intersectionRatio >= 0.55 && !touched.current) demo = setTimeout(() => { if (!touched.current) { touched.current = true; wash?.demo(); } }, 500);
        }, { threshold: [0, 0.35, 0.55] });
        io.observe(stage.current); watchers.push(io);
        document.addEventListener("visibilitychange", show);
      } catch { if (live) setBroken(true); }
    })();
    return () => {
      live = false; clearTimeout(demo);
      watchers.forEach((w) => w.disconnect());
      document.removeEventListener("visibilitychange", show);
      wash?.dispose();
      if (engine.current === wash) engine.current = null;
      setReady(false);
    };
  }, [near, broken, calm, round]);

  useEffect(() => () => { audio.current?.dispose(); audio.current = null; clearTimeout(idle.current); }, []);

  // While armed, touches wash instead of scroll. iOS needs this as well as touch-action.
  useEffect(() => {
    const el = surface.current;
    if (!armed || !el) return;
    const hold = (e: TouchEvent) => { if (e.cancelable) e.preventDefault(); };
    el.addEventListener("touchstart", hold, { passive: false });
    el.addEventListener("touchmove", hold, { passive: false });
    const stop = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape") setArmed(false); };
    addEventListener("keydown", stop);
    return () => { el.removeEventListener("touchstart", hold); el.removeEventListener("touchmove", hold); removeEventListener("keydown", stop); };
  }, [armed]);

  useEffect(() => { if (finished && focusCard.current) { focusCard.current = false; card.current?.focus({ preventScroll: true }); } }, [finished]);

  // Give scrolling back if the visitor wanders off
  const rest = () => { clearTimeout(idle.current); idle.current = setTimeout(() => setArmed(false), 25_000); };

  const arm = () => {
    touched.current = true;
    rest();
    setArmed(true);
    const box = stage.current!.getBoundingClientRect(), top = 80, bottom = innerHeight - (innerWidth < 768 ? 84 : 12);
    const shift = box.top < top ? box.top - top : box.bottom > bottom ? Math.min(box.bottom - bottom, box.top - top) : 0;
    if (Math.abs(shift) > 4) scrollBy({ top: shift, behavior: calm ? "auto" : "smooth" });
  };

  const fresh = (to: ComparisonId, nozzle: Nozzle, play: boolean) => {
    const wash = engine.current;
    touched.current = true;
    setFinished(false); setPeek(false); setStarted(false); setSelfWash(false); setMode(nozzle);
    latest.current = { id: to, mode: nozzle };
    wash?.setNozzle(nozzle);
    if (to === id) wash?.reset();
    else {
      setId(to); setReady(false);
      wash?.load(to).then((ok) => { if (ok) setReady(true); }, () => setBroken(true));
    }
    if (play && touch) arm(); else setArmed(false);
  };

  const spots = (e: PointerEvent): [number, number][] => {
    const box = surface.current!.getBoundingClientRect(), lift = e.pointerType === "touch" ? REACH : 0;
    const all = e.nativeEvent.getCoalescedEvents?.() ?? [];
    return (all.length ? all : [e.nativeEvent]).map((p) => [
      Math.min(box.width, Math.max(0, p.clientX - box.left)), Math.min(box.height, Math.max(0, p.clientY - box.top - lift)),
    ]);
  };

  const down = (e: PointerEvent) => {
    if (e.button || finished || !ready || press.current) return;
    if (e.pointerType !== "mouse" && !armed) { press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, tap: true }; return; }
    press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, tap: false };
    surface.current!.setPointerCapture(e.pointerId);
    touched.current = true;
    setStarted(true); setSelfWash(false); rest();
    engine.current?.aim(spots(e), true);
  };
  const move = (e: PointerEvent) => {
    if (finished || !ready) return;
    const p = press.current;
    if (p && p.id === e.pointerId && !p.tap) engine.current?.aim(spots(e), true);
    else if (!p && e.pointerType === "mouse") engine.current?.aim(spots(e), false);
  };
  const up = (e: PointerEvent) => {
    const p = press.current;
    if (!p || p.id !== e.pointerId) return;
    press.current = null;
    if (p.tap) { if (e.type === "pointerup" && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 10 && e.timeStamp - p.at < 600) arm(); return; }
    rest();
    engine.current?.release();
    if (e.pointerType !== "mouse") engine.current?.leave();
  };

  const steer = () => {
    const k = keys.current, axis = (a: string, b: string) => (k.has(b) ? 1 : 0) - (k.has(a) ? 1 : 0);
    engine.current?.steer(axis("ArrowLeft", "ArrowRight"), axis("ArrowUp", "ArrowDown"), k.has(" "));
  };
  const onKey = (e: KeyboardEvent) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(e.key) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (finished) return;
    e.preventDefault();
    if (e.repeat) return;
    setSelfWash(false);
    if (e.type === "keydown") { keys.current.add(e.key); touched.current = true; focusCard.current = true; if (e.key === " ") setStarted(true); }
    else keys.current.delete(e.key);
    steer();
  };

  const toggleSound = async () => {
    const on = !sound;
    setSound(on);
    if (on && !audio.current) {
      const { WashSound } = await import("./wash-sound");
      audio.current ??= new WashSound();
      if (engine.current) engine.current.sound = audio.current;
    }
    audio.current?.setOn(on);
  };

  const look = (on: boolean) => { setPeek(on); engine.current?.before(on); };

  const save = async () => {
    const shot = engine.current?.snapshot();
    if (!shot || !root.current) return;
    const { savePicture } = await import("./wash-picture");
    await savePicture(shot, { heading: getComputedStyle(root.current.querySelector("h2")!).fontFamily, body: getComputedStyle(document.body).fontFamily });
  };

  const auto = () => { touched.current = true; focusCard.current = true; setStarted(true); setArmed(false); setSelfWash(true); engine.current?.cleanAll(); };
  const writing = mode === "write";
  const hint = writing ? (touch ? "Write with your finger" : "Hold and drag to write") : "Hold and drag to wash";

  return (
    <div ref={root} className="grid gap-x-12 gap-y-6 lg:grid-cols-[minmax(270px,1fr)_minmax(0,2.35fr)] lg:grid-rows-[auto_1fr]">
      <div className="lg:pt-2">
        <h2>Have a go yourself</h2>
        <p className="mt-3 max-w-[44ch] text-lg lg:mt-4">These are photos of real Triton jobs. Wash off the dirt to see how each one came up.</p>
      </div>

      <div className="min-w-0 max-sm:-mx-3 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        {broken
          ? <Compare key={id} id={id} sizes={SIZES} className="aspect-[4/5] w-full sm:aspect-[1.08/1]" />
          : (
            <div ref={stage} style={{ "--focus": `${job.focus[0] * 100}% ${job.focus[1] * 100}%` } as CSSProperties} className="relative h-[min(116vw,calc(100svh-190px),560px)] min-h-[340px] w-full rounded-[20px] shadow-[0_30px_60px_-24px_rgb(2_12_26/.9)] select-none sm:h-[min(78vw,calc(100svh-190px),720px)] lg:h-[clamp(460px,calc(100svh-215px),720px)]">
              <Photo name={`ba-${id}-before`} alt={`${finished ? "Before and after" : "Before"}: ${alt}`} sizes={SIZES}
                className={`absolute inset-0 h-full w-full rounded-[20px] object-cover [object-position:var(--focus)] ${ready ? "opacity-0" : ""}`} />
              <div ref={host} className="pointer-events-none absolute inset-0" />
              <div ref={surface} role="application" tabIndex={0} aria-label={`${title}, dirty. Use the arrow keys to move the pressure washer and hold Space to spray.`}
                onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
                onPointerLeave={(e) => { if (e.pointerType === "mouse" && !press.current) engine.current?.leave(); }}
                onKeyDown={onKey} onKeyUp={onKey} onBlur={() => { keys.current.clear(); steer(); }}
                onContextMenu={(e) => { if (armed) e.preventDefault(); }}
                className={`absolute inset-0 rounded-[20px] outline-offset-4 [-webkit-touch-callout:none] focus-visible:outline-white ${armed ? "touch-none" : ""} ${finished ? "" : "cursor-crosshair"}`} />

              <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-2 sm:inset-x-4 sm:top-4">
                <div ref={meter} role="progressbar" aria-label="Clean" aria-valuemin={0} aria-valuemax={100} aria-valuenow={0}
                  className={`relative overflow-hidden rounded-full bg-deep/85 px-4 text-white shadow-[0_4px_14px_rgb(4_20_40/.35)] ${writing || finished ? "hidden" : ""}`}>
                  <span aria-hidden="true" className="absolute inset-y-0 left-0 bg-blue" style={{ width: "var(--clean, 0%)" }} />
                  <span className="font-display relative flex min-h-11 items-center gap-1.5 text-[15px] font-semibold tabular-nums"><span><span ref={number} className="text-xl font-bold">0</span>%</span> clean</span>
                </div>
                {writing && <button type="button" onClick={() => fresh(id, "wash", true)} className={`${pill} pointer-events-auto`}>Back to washing</button>}
                {finished && (
                  <button type="button" aria-pressed={peek}
                    onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); look(true); }} onPointerUp={() => look(false)} onPointerCancel={() => look(false)}
                    onClick={(e) => { if (e.detail === 0) look(!peek); }} onContextMenu={(e) => e.preventDefault()}
                    className={`${pill} pointer-events-auto touch-none [-webkit-touch-callout:none] ${peek ? "!bg-white !text-navy" : ""}`}>{peek ? "Before" : "Hold to see before"}</button>
                )}
                <div className="pointer-events-auto flex gap-2">
                  {armed && <button type="button" onClick={() => setArmed(false)} className={`${pill} !bg-white !text-navy`}>Done<span className="sr-only">, go back to scrolling</span></button>}
                  <button type="button" aria-pressed={sound} onClick={toggleSound} aria-label="Sound" className={`${pill} !px-3`}><Glyph name={sound ? "sound" : "mute"} /></button>
                </div>
              </div>

              {!finished && ready && !selfWash && (
                <div className="pointer-events-none absolute inset-x-3 bottom-5 flex justify-center">
                  {touch && !armed
                    ? <button type="button" onClick={arm} className="btn btn-light pointer-events-auto"><Glyph name={writing ? "pen" : "spray"} /> {started ? "Carry on" : writing ? "Start writing" : "Start washing"}</button>
                    : <p className={`${pill} transition-opacity duration-300 ${started ? "opacity-0" : ""}`}>{hint}</p>}
                </div>
              )}

              {finished && (
                <div ref={card} tabIndex={-1} aria-label={`${title}, washed clean`} role="group"
                  className="absolute inset-x-[-1px] bottom-[-1px] rounded-b-[21px] bg-gradient-to-t from-deep via-deep/75 to-transparent px-4 pt-16 pb-4 transition-[opacity,translate] delay-700 duration-500 outline-none sm:px-6 sm:pb-6 starting:translate-y-6 starting:opacity-0">
                  <p className="font-display text-[15px] font-semibold">Real Triton job</p>
                  <h3 className="text-[1.5rem] sm:text-[1.8rem]">{title}</h3>
                  <div className="mt-3 flex flex-wrap gap-2.5">
                    <Link href={quoteHref(job.services)} className="btn flex-auto !px-4 whitespace-nowrap sm:flex-none sm:!px-6">Get this done at mine</Link>
                    <button type="button" onClick={() => fresh(next.id, "wash", true)} className="btn btn-light flex-auto !px-4 whitespace-nowrap sm:flex-none sm:!px-6">Next job</button>
                  </div>
                </div>
              )}
              <p aria-live="polite" className="sr-only">{finished ? `${title} washed clean.` : ""}</p>
            </div>
          )}

        {!broken && (
          <div className="relative mt-4 flex gap-2.5">
            {writing && <Tool key="save" icon="save" onClick={save}>Save picture</Tool>}
            {writing || finished
              ? <Tool key="again" icon="again" onClick={() => fresh(id, mode, true)}>{writing ? "Start again" : "Wash it again"}</Tool>
              : <Tool key="auto" icon="spray" onClick={auto}>Clean it for me</Tool>}
            {!writing && <Tool key="mode" icon="pen" onClick={() => fresh(id, "write", true)}>Write in the dirt</Tool>}
          </div>
        )}
      </div>

      <ul aria-label="Pick a job" className="grid grid-cols-2 content-start gap-2.5 max-sm:-mx-3 lg:mt-3 lg:grid-cols-1 lg:gap-3">
        {comparisons.map((c) => (
          <li key={c.id}>
            <button type="button" aria-pressed={id === c.id} onClick={() => { if (c.id !== id) fresh(c.id, mode, false); }}
              className="font-display flex min-h-[60px] w-full items-center gap-3 rounded-2xl border-2 border-white/40 p-1.5 pr-3 text-left text-[15px] leading-tight font-semibold transition-colors hover:border-white focus-visible:outline-white aria-pressed:border-white aria-pressed:bg-white aria-pressed:text-navy lg:min-h-[76px] lg:gap-4 lg:text-lg">
              <span className="relative size-12 flex-none overflow-hidden rounded-[10px] lg:size-[60px]">
                <Photo name={`ba-${c.id}-${done.has(c.id) ? "after" : "before"}`} alt="" sizes="60px" className="h-full w-full object-cover" />
                {done.has(c.id) && <span className="absolute right-0 bottom-0 grid size-5 place-items-center rounded-tl-lg bg-blue text-white"><Icon name="Check" className="size-4" /><span className="sr-only">Washed</span></span>}
              </span>
              {c.title}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
