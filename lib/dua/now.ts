// Which supplications belong to this very moment. A pure function of the clock
// and the prayer times, so the app never guesses: the same minute always gives
// the same answer.

import { prayerSlots, type PrayerKey } from "../prayer-times";
import type { MomentId } from "./moments";

export interface DuaNow {
  /** The part of the day we are in: since which prayer time. */
  period: PrayerKey;
  /** What to say now, most fitting first. */
  moments: MomentId[];
  /** When this answer changes next. */
  until: Date;
}

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
/** After Isha the prayer's own adhkar come first for this long, then sleep. */
export const ISHA_FIRST_MS = 1.5 * HOUR;
/** Before Fajr, this long, waking up is more likely than going to bed. */
export const WAKING_MS = 1 * HOUR;

const FITTING: Record<Exclude<PrayerKey, "isha">, MomentId[]> = {
  fajr: ["morning", "after-fajr", "waking"],
  // The morning adhkar are best before sunrise but may still be said after it.
  sunrise: ["morning", "waking"],
  dhuhr: ["after-dhuhr"],
  asr: ["evening", "after-asr"],
  maghrib: ["after-maghrib", "evening"],
};

export function duaNow(now = new Date()): DuaNow {
  // Yesterday's and tomorrow's times too: before Fajr the last prayer was
  // yesterday's Isha. Half a day at a time, because the day the clocks change
  // is not 24 hours long and a whole step can jump past it.
  const line = [-DAY, -DAY / 2, 0, DAY / 2, DAY]
    .flatMap((d) => prayerSlots(new Date(now.getTime() + d)))
    .sort((a, b) => a.time.getTime() - b.time.getTime());
  let i = 0;
  while (i + 1 < line.length && line[i + 1].time.getTime() <= now.getTime()) i++;
  const since = line[i];
  const next = line[i + 1].time;

  if (since.key !== "isha") return { period: since.key, moments: FITTING[since.key], until: next };

  const bed = new Date(Math.min(since.time.getTime() + ISHA_FIRST_MS, next.getTime()));
  const wake = new Date(Math.max(next.getTime() - WAKING_MS, bed.getTime()));
  if (now < bed) return { period: "isha", moments: ["after-isha", "sleep"], until: bed };
  if (now < wake) return { period: "isha", moments: ["sleep", "after-isha"], until: wake };
  return { period: "isha", moments: ["waking", "sleep"], until: next };
}
