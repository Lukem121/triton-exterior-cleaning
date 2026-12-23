"use client";
import { useEffect, useRef, useState } from "react";
import type { VanScene } from "./scene/van-scene";

/** Triton's van in 3D. Fills its parent; drag sideways to turn it. */
export function VanCanvas({ className = "" }: { className?: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    let scene: VanScene | undefined, off = false;
    const el = host.current!;
    const fail = () => {
      setLive(false);
      scene?.dispose();
      scene = undefined;
    };
    // Only fetch the 3D code when the van is about to come into view
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      import("./scene/van-scene")
        .then(({ VanScene }) => {
          if (off) return;
          scene = new VanScene(el, { onReady: () => setLive(true), onFail: fail, reduced: matchMedia("(prefers-reduced-motion: reduce)").matches });
        })
        .catch(fail);
    }, { rootMargin: "400px" });
    io.observe(el);
    return () => {
      off = true;
      io.disconnect();
      scene?.dispose();
    };
  }, []);

  return (
    <div ref={host} role="img" aria-label="Triton’s white van, signwritten with the logo, services and phone number" className={`relative size-full ${className}`}>
      <div aria-hidden="true" className={`absolute inset-0 bg-[url(/van-poster.webp)] bg-contain bg-center bg-no-repeat ${live ? "invisible" : ""}`} />
    </div>
  );
}
