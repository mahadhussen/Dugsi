"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { skyAt } from "@/lib/sky";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
/** By day, until the clock is known. */
const STILL = "linear-gradient(rgb(20 78 110), rgb(50 108 134) 58%, rgb(142 186 194))";

interface Arc {
  path: string;
  at: (way: number) => [number, number];
}

/**
 * The sky as it is right now, with the sun or the moon where it stands on its
 * way across. The arc keeps clear of the words: under them on a phone, beside
 * them on a wide screen.
 */
export default function Himmel({ now, className = "", children }: { now: Date | null; className?: string; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLDivElement>(null);
  const orb = useRef<HTMLSpanElement>(null);
  const risen = useRef(false);
  const [arc, setArc] = useState<Arc | null>(null);
  const sky = now ? skyAt(now) : null;

  const measure = useCallback(() => {
    const el = box.current;
    const text = words.current;
    if (!el || !text) return;
    const w = el.clientWidth;
    const h = el.clientHeight;
    const wide = w >= 900;
    const edge = wide ? 70 : 34;
    const left = wide ? w * 0.36 : edge;
    const right = w - edge;
    const foot = h - (wide ? 30 : 20);
    const below = text.offsetTop + text.offsetHeight + 34;
    const peak = Math.max(foot - (right - left) * 0.4, wide ? h * 0.2 : Math.min(below, foot - (h < 200 ? 24 : 40)));
    const at = (way: number): [number, number] => [left + (right - left) * way, foot - (foot - peak) * Math.sin(Math.PI * way)];
    const path = Array.from({ length: 61 }, (_, i) => (i ? "L" : "M") + at(i / 60).map((v) => v.toFixed(1)).join(" ")).join("");
    setArc((was) => (was?.path === path ? was : { path, at }));
  }, []);
  useIsoLayoutEffect(() => {
    measure();
    const ro = new ResizeObserver(measure);
    if (box.current) ro.observe(box.current);
    if (words.current) ro.observe(words.current);
    return () => ro.disconnect();
  }, [measure]);

  const spot = arc && sky ? arc.at(sky.way) : null;
  // The first time it is shown it travels to its place, once.
  useEffect(() => {
    if (!spot || !arc || !sky || risen.current) return;
    risen.current = true;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const way = sky.way;
    orb.current?.animate(
      Array.from({ length: 25 }, (_, i) => ({ transform: `translate(${arc.at((way * i) / 24).map((v) => `${v}px`).join(",")})` })),
      { duration: 1400, easing: "cubic-bezier(.23,1,.32,1)" },
    );
  });

  return (
    <div
      ref={box}
      className={`himmel ${className}`}
      style={{ background: sky ? `linear-gradient(rgb(${sky.shade[0]}), rgb(${sky.shade[1]}) 58%, rgb(${sky.shade[2]}))` : STILL }}
    >
      <svg className="pointer-events-none absolute inset-0 -z-10 h-full w-full" aria-hidden>
        {arc && sky && <path d={arc.path} fill="none" stroke="#fff" strokeOpacity=".34" strokeWidth="1.3" />}
      </svg>
      {spot && sky && <span ref={orb} aria-hidden className={`orb ${sky.day ? "" : "orb-moon"}`} style={{ transform: `translate(${spot[0]}px, ${spot[1]}px)` }} />}
      <div ref={words}>{children}</div>
    </div>
  );
}
