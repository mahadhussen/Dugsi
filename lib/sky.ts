// The sky over Gothenburg at a given moment: its colours, and how far the sun
// (or at night the moon) has come on its way. All of it follows the day's own
// prayer times, so the light turns when it turns outside.

import { formatTime, prayerSlots, type PrayerKey } from "./prayer-times";

const DAY_MIN = 24 * 60;
export type Rgb = [number, number, number];
type Shade = [top: Rgb, middle: Rgb, foot: Rgb];

/** Minutes since midnight in Gothenburg. */
export function minutesOf(d: Date): number {
  const [h, m] = formatTime(d).split(":").map(Number);
  return h * 60 + m;
}

export interface Sky {
  /** Top, middle and foot of the sky, dark enough at the top for white text. */
  shade: Shade;
  /** The sun is up. */
  day: boolean;
  /** 0 at rising to 1 at setting: of the sun by day, of the moon by night. */
  way: number;
}

const NIGHT: Shade = [[9, 24, 38], [16, 42, 58], [28, 66, 78]];
const DAWN: Shade = [[24, 48, 74], [74, 94, 116], [188, 152, 134]];
const SUNRISE: Shade = [[30, 76, 102], [72, 110, 126], [232, 196, 154]];
const DAY: Shade = [[20, 78, 110], [50, 108, 134], [142, 186, 194]];
const LATE: Shade = [[26, 78, 106], [82, 118, 130], [206, 176, 136]];
const SUNSET: Shade = [[30, 58, 88], [110, 98, 108], [212, 146, 104]];
const DUSK: Shade = [[16, 36, 60], [48, 66, 92], [128, 104, 112]];

export function skyAt(now: Date): Sky {
  const at = Object.fromEntries(prayerSlots(now).map((s) => [s.key, minutesOf(s.time)])) as Record<PrayerKey, number>;
  const m = minutesOf(now);
  // In June Isha falls after midnight, which here is still the same evening.
  const isha = at.isha < at.maghrib ? at.isha + DAY_MIN : at.isha;
  const between = (a: number, b: number, t: number) => a + (b - a) * t;
  const line: [number, Shade][] = [
    [isha - DAY_MIN, NIGHT],
    [at.fajr - 20, NIGHT],
    [between(at.fajr, at.sunrise, 0.55), DAWN],
    [at.sunrise + 5, SUNRISE],
    [between(at.sunrise, at.dhuhr, 0.5), DAY],
    [between(at.dhuhr, at.asr, 0.5), DAY],
    [between(at.asr, at.maghrib, 0.4), LATE],
    [at.maghrib - 5, SUNSET],
    [between(at.maghrib, isha, 0.5), DUSK],
    [isha, NIGHT],
    [DAY_MIN * 2, NIGHT],
  ];
  let i = 0;
  while (i < line.length - 2 && m >= line[i + 1][0]) i++;
  const t = Math.max(0, Math.min(1, (m - line[i][0]) / Math.max(1, line[i + 1][0] - line[i][0])));
  const shade = line[i][1].map((c, j) => c.map((v, k) => Math.round(between(v, line[i + 1][1][j][k], t)))) as Shade;

  const day = m >= at.sunrise && m <= at.maghrib;
  const way = day ? (m - at.sunrise) / (at.maghrib - at.sunrise) : ((m > at.maghrib ? m : m + DAY_MIN) - at.maghrib) / (DAY_MIN - at.maghrib + at.sunrise);
  return { shade, day, way };
}
