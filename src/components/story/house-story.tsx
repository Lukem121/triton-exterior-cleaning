"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type FocusEvent } from "react";
import { getLook, onLook } from "@/components/house/look";
import type { Rooms, StoryScene } from "@/components/house/scene/story-scene";
import { Icon } from "@/components/icons";
import { Wave } from "@/components/wave";
import { copy, quoteHref } from "@/lib/site";
import css from "./story.module.css";
import { skyAt } from "./story-sky";

const { home, about } = copy;
const [washing, gutters, windows] = home.help;
const linkText = [["About pressure washing", washing], ["About gutters", gutters], ["About windows", windows]] as const;
/** When each set of words is up, in screens scrolled since the scene was pinned. */
const SHOWN: [number, number][] = [[-9, 0.36], [0.44, 1.68], [1.8, 2.72], [2.82, 3.28], [3.42, 9]];
/** Screens of scrolling while pinned: the section's height less the screen itself. */
const PINNED = 3.75;
const FADE = 0.09;
const link = "font-display inline-flex min-h-11 items-center gap-2 font-semibold text-blue underline decoration-2 underline-offset-4 hover:text-navy";
const clamp = (v: number) => Math.max(0, Math.min(1, v));

function Still({ n, alt }: { n: number; alt: string }) {
  // Lazy and not shown when the film plays, so then it is never fetched
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/story/day-${n}.webp`} alt={alt} width={960} height={720} loading="lazy" decoding="async" />;
}

/** "A day with Triton": a house is cleaned from dawn to dusk as the page is scrolled. */
export function HouseStory() {
  const section = useRef<HTMLElement>(null), host = useRef<HTMLDivElement>(null), words = useRef<HTMLDivElement>(null);
  const [still, setStill] = useState(false);

  useEffect(() => {
    const el = section.current!, box = host.current!;
    if (still || !matchMedia("(prefers-reduced-motion: no-preference) and (scripting: enabled)").matches) return;
    const beats = [...words.current!.children] as HTMLElement[];
    let scene: StoryScene | undefined, off = false, loading = false, raf = 0, shown = NaN, last = 0, onScreen = false, rooms: Rooms | undefined;

    const target = () => { const r = el.getBoundingClientRect(); return Math.max(-1, Math.min(PINNED + 1, -r.top / box.clientHeight)); };

    const measure = () => {
      const W = box.clientWidth, H = box.clientHeight, top = 80, side = matchMedia("(orientation: landscape)").matches;
      const bar = matchMedia("(min-width: 768px)").matches ? 0 : 76, at = (i: number) => ({ top: beats[i].offsetTop, end: beats[i].offsetTop + beats[i].offsetHeight });
      if (side) {
        const x = beats[1].offsetLeft + beats[1].offsetWidth + W * 0.02, room = { x, y: top, w: W - x - W * 0.02, h: H - top - bar - 12 };
        rooms = { open: room, card: room, close: room };
      } else {
        const card = Math.min(...[1, 2, 3].map((i) => at(i).top)), gap = W < 600 ? 6 : 80, below = (i: number) => ({ x: 6, y: at(i).end + gap, w: W - 12, h: H - bar - at(i).end - gap - 8 });
        rooms = { open: below(0), card: { x: 6, y: top, w: W - 12, h: card - top - 8 }, close: below(4) };
      }
    };

    const paint = (s: number) => {
      const sky = skyAt(s), set = (k: string, v: string | number) => el.style.setProperty(k, String(v));
      set("--top", sky.top); set("--mid", sky.mid); set("--low", sky.low);
      set("--sun", sky.sun); set("--sun-x", `${sky.sunX}%`); set("--sun-y", `${sky.sunY}%`); set("--sun-on", sky.sunOn); set("--stars", sky.stars);
      beats.forEach((b, i) => {
        const [from, to] = SHOWN[i], into = clamp((s - from) / FADE), out = clamp((s - to) / FADE);
        b.style.opacity = String(into * (1 - out));
        b.style.transform = `translateY(${((1 - into) * 28 - out * 28).toFixed(1)}px)`;
        b.toggleAttribute("data-on", into > 0.5 && out < 0.5);
      });
    };

    const tick = (now: number) => {
      raf = 0;
      const to = target(), dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      // Smooths out the steps of a mouse wheel. A jump up or down the page is taken straight away
      shown = Number.isNaN(shown) || Math.abs(to - shown) > 1.5 ? to : shown + (to - shown) * (1 - Math.exp(-dt * 11));
      if (Math.abs(to - shown) < 0.0004) shown = to;
      paint(shown);
      scene?.setProgress(shown);
      if (shown !== to && onScreen) raf = requestAnimationFrame(tick);
    };
    const run = () => { if (!raf && onScreen) { last = performance.now(); raf = requestAnimationFrame(tick); } };

    const giveUp = () => {
      if (off) return;
      const s = target(), seen = SHOWN.findIndex(([a, b]) => s >= a - 0.05 && s <= b + 0.1), reading = s > -0.5 && s < PINNED + 0.5;
      setStill(true);
      // Keep the reader at the same words
      if (reading) requestAnimationFrame(() => beats[Math.max(0, seen)].scrollIntoView({ block: "center", behavior: "instant" }));
    };
    const load = () => {
      if (scene || loading) return;
      loading = true;
      import("@/components/house/scene/story-scene").then(({ StoryScene }) => {
        loading = false;
        if (off || scene || !near) return;
        if (!rooms) measure();
        scene = new StoryScene(box, { look: getLook(), rooms: () => rooms!, reduced: false, onReady: () => {}, onFail: giveUp });
        scene.setProgress(target());
      }).catch(giveUp);
    };

    let near = false;
    const watch = (margin: string, f: (inside: boolean) => void) => { const io = new IntersectionObserver(([e]) => f(e.isIntersecting), { rootMargin: margin }); io.observe(el); return io; };
    const watching = [
      watch("0px", (v) => { onScreen = v; run(); }),
      watch("130% 0px", (v) => { if (v) { near = true; load(); } }),
      // Far enough away to be worth handing the memory back
      watch("320% 0px", (v) => { if (!v) { near = false; scene?.dispose(); scene = undefined; } }),
    ];
    const ro = new ResizeObserver(() => { measure(); scene?.relayout(); run(); });
    ro.observe(box);
    beats.forEach((b) => ro.observe(b));
    addEventListener("scroll", run, { passive: true });
    const offLook = onLook(() => scene?.setLook(getLook()));
    return () => {
      off = true;
      cancelAnimationFrame(raf);
      removeEventListener("scroll", run);
      watching.forEach((io) => io.disconnect());
      ro.disconnect();
      offLook();
      scene?.dispose();
      beats.forEach((b) => { b.style.opacity = b.style.transform = ""; });
    };
  }, [still]);

  /** Tabbing to a link brings its part of the day into view. */
  const reveal = (e: FocusEvent) => {
    const el = section.current!, beats = [...words.current!.children], i = beats.findIndex((b) => b.contains(e.target)), h = host.current!.clientHeight;
    if (!h || i < 0 || beats[i].hasAttribute("data-on")) return;
    const [a, b] = SHOWN[i], s = i === 0 ? 0 : i === beats.length - 1 ? PINNED : (a + b) / 2;
    scrollTo({ top: el.getBoundingClientRect().top + scrollY + s * h, behavior: "instant" });
  };

  return (
    <section ref={section} aria-labelledby="story-title" className={css.story} data-still={still || undefined}>
      <Wave flip className={`${css.edge} ${css.first} fill-white`} />
      <div className={css.pin}>
        <div aria-hidden="true" className={`${css.film} ${css.sky}`}>
          <div className="absolute inset-0 bg-[radial-gradient(1.5px_1.5px_at_8%_14%,#fff,transparent),radial-gradient(1px_1px_at_19%_31%,#fff,transparent),radial-gradient(1.4px_1.4px_at_33%_11%,#fff,transparent),radial-gradient(1px_1px_at_44%_24%,#fff,transparent),radial-gradient(1.7px_1.7px_at_57%_13%,#fff,transparent),radial-gradient(1px_1px_at_66%_29%,#fff,transparent),radial-gradient(1.3px_1.3px_at_78%_12%,#fff,transparent),radial-gradient(1px_1px_at_88%_26%,#fff,transparent),radial-gradient(1.4px_1.4px_at_95%_15%,#fff,transparent),radial-gradient(1px_1px_at_5%_46%,#fff,transparent),radial-gradient(1.2px_1.2px_at_93%_44%,#fff,transparent)]" style={{ opacity: "var(--stars,0)" } as CSSProperties} />
          <div className="absolute size-0" style={{ left: "var(--sun-x)", top: "var(--sun-y)", opacity: "var(--sun-on,0)" } as CSSProperties}>
            <div className="absolute size-[min(120vw,820px)] -translate-1/2 rounded-full bg-[radial-gradient(closest-side,var(--sun),transparent)] opacity-55" />
            <div className="absolute size-[clamp(54px,7vw,92px)] -translate-1/2 rounded-full bg-(--sun) shadow-[0_0_60px_18px_var(--sun)] brightness-110" />
          </div>
        </div>
        <div ref={host} aria-hidden="true" className={css.film} />
        <div ref={words} onFocus={reveal} className={`wrap ${css.beats}`}>
          <div className={`${css.beat} ${css.open}`}>
            <div>
              <h2 id="story-title">{home.helpTitle}</h2>
              <p className="mt-3 text-[17px] font-medium sm:text-lg">{about.values[1].text.split(". ")[0]}.</p>
            </div>
            <Still n={1} alt="A model of a house with a mossy driveway and patio at dawn, with Triton’s van parked outside" />
          </div>
          {linkText.map(([label, h], i) => (
            <article key={h.title} className={`${css.beat} ${css.card}`}>
              <div>
                <h3 className="text-[1.25rem] text-navy lg:text-[1.6rem]">{h.title}</h3>
                <p className="mt-2 text-[15px] leading-normal sm:text-[16px] lg:mt-3 lg:text-[17px]">{h.text}</p>
                <Link href={h.href} className={`${link} mt-1`}>{label} <Icon name="Arrow" /></Link>
              </div>
              <Still n={i + 2} alt={["The cleaner washing the patio with a spray lance", "The cleaner clearing the gutter with a long pole", "The cleaner washing the conservatory in the evening sun"][i]} />
            </article>
          ))}
          <div className={`${css.beat} ${css.close}`}>
            <div>
              <h3 className="font-[family-name:var(--font-poppins-italic)] text-[clamp(1.6rem,1.2rem+1.6vw,2.4rem)] leading-[1.08] font-extrabold tracking-[-.02em] italic">{about.resultsTitle}</h3>
              <p className="mt-3 text-[16px] sm:text-lg">{about.results[1]}</p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link href={quoteHref([])} className="btn !min-h-[48px] !px-5 !py-2">Get a Quote <Icon name="Arrow" /></Link>
                <Link href="/services/" className="btn btn-light !min-h-[48px] !px-5 !py-2">View All Services</Link>
              </div>
            </div>
            <Still n={5} alt="The same house spotless at dusk, its windows lit, and the cleaner giving a thumbs up" />
          </div>
        </div>
      </div>
      <Wave className={`${css.edge} ${css.last} fill-white`} />
    </section>
  );
}
