// The sky over Gothenburg at a given moment, for the picture on the front page.
// Heights come from the day's own prayer times: the curve crosses the horizon
// at sunrise and sunset and peaks at Dhuhr, so a December sun stays low and a
// June sun climbs, as they do outside.

import { formatTime, prayerSlots, type PrayerKey } from "./prayer-times";

const DAY_MIN = 24 * 60;
export type Rgb = [number, number, number];

/** Minutes since midnight in Gothenburg. */
export function minutesOf(d: Date): number {
  const [h, m] = formatTime(d).split(":").map(Number);
  return h * 60 + m;
}

export interface Sky {
  /** 0 to 1 across the day. */
  x: number;
  /** Above the horizon 0 to 1 (1 = the highest the sun gets in a year); below it negative. */
  height: number;
  day: boolean;
  points: { key: PrayerKey; label: string; time: string; x: number; isPrayer: boolean; passed: boolean }[];
  /** The sun's whole path today, x and height in the same units. */
  path: [number, number][];
  top: string;
  bottom: string;
  starry: number;
}

/** The highest value the curve reaches here, at midsummer. */
const HIGHEST = 1.75;

const NIGHT: [Rgb, Rgb] = [[7, 24, 33], [20, 62, 62]];
const DUSK: [Rgb, Rgb] = [[27, 52, 74], [205, 140, 92]];
const DAY: [Rgb, Rgb] = [[24, 88, 104], [126, 184, 164]];

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t)) as Rgb;
const css = (c: Rgb) => `rgb(${c.join(" ")})`;

export function skyAt(now: Date): Sky {
  const slots = prayerSlots(now);
  const at = (k: PrayerKey) => minutesOf(slots.find((s) => s.key === k)!.time);
  const noon = at("dhuhr");
  const wave = (min: number) => Math.cos((2 * Math.PI * (min - noon)) / DAY_MIN);
  const horizon = (wave(at("sunrise")) + wave(at("maghrib"))) / 2;
  // A square root lifts the low winter arc enough to be seen, and keeps the order.
  const height = (min: number) => {
    const h = (wave(min) - horizon) / HIGHEST;
    return Math.sign(h) * Math.sqrt(Math.abs(h));
  };
  const t = minutesOf(now);
  const h = height(t);
  const dayness = clamp((h - 0.05) / 0.3);
  const nightness = clamp((-h - 0.05) / 0.3);
  const shade = (i: 0 | 1) => css(h >= 0 ? mix(DUSK[i], DAY[i], dayness) : mix(DUSK[i], NIGHT[i], nightness));
  return {
    x: t / DAY_MIN,
    height: h,
    day: h >= 0,
    points: slots.map((s) => ({
      key: s.key,
      label: s.label,
      time: formatTime(s.time),
      x: minutesOf(s.time) / DAY_MIN,
      isPrayer: s.isPrayer,
      passed: s.time.getTime() <= now.getTime(),
    })),
    path: Array.from({ length: 97 }, (_, i) => [i / 96, height((i / 96) * DAY_MIN)] as [number, number]),
    top: shade(0),
    bottom: shade(1),
    starry: nightness,
  };
}
