"use client";
import { useEffect, useRef, useState } from "react";
import type { clips } from "@/lib/site";

/** A short silent job video. Downloads and plays only while on screen; tap to pause. */
export function Clip({ clip }: { clip: (typeof clips)[number] }) {
  const video = useRef<HTMLVideoElement>(null);
  const stopped = useRef(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const el = video.current!;
    stopped.current = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) el.pause();
      else if (!stopped.current) el.play().catch(() => {});
    }, { threshold: 0.6 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const toggle = () => {
    const el = video.current!;
    stopped.current = !el.paused;
    if (el.paused) el.play().catch(() => {});
    else el.pause();
  };

  return (
    <figure>
      <button type="button" onClick={toggle} aria-label={`${playing ? "Pause" : "Play"} video: ${clip.title}`}
        className="group relative block aspect-[9/16] w-full overflow-hidden rounded-[20px] bg-navy shadow-lift">
        <video ref={video} src={`/video/${clip.id}.mp4`} poster={`/video/${clip.id}.webp`} muted loop playsInline preload="none"
          onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} className="h-full w-full object-cover" />
        <span aria-hidden="true" className={`absolute right-3 bottom-3 grid size-12 place-items-center rounded-full bg-white text-navy shadow-lg transition-opacity ${playing ? "opacity-75 group-hover:opacity-100" : ""}`}>
          <svg viewBox="0 0 24 24" fill="currentColor" className="size-6"><path d={playing ? "M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" : "M8 5v14l11-7z"} /></svg>
        </span>
      </button>
      <figcaption className="mt-3">
        <a href={clip.href} className="font-display font-semibold text-navy underline-offset-4 hover:underline">{clip.title}</a>
      </figcaption>
    </figure>
  );
}
