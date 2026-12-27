// How many times each dua has been said today, per moment of the day, kept on
// this device only. A new day starts at 03:00, so the adhkar said in bed after
// midnight still belong to the evening before.

import { useSyncExternalStore } from "react";
import type { MomentId } from "./moments";

const KEY = "dugsi:dua-counts:v1";
interface Stored {
  day: string;
  counts: Record<string, number>;
}
const NONE: Record<string, number> = {};
let cache: Stored | null = null;
const listeners = new Set<() => void>();

export function countDay(now = new Date()): string {
  const d = new Date(now.getTime() - 3 * 60 * 60 * 1000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function read(): Stored {
  const day = countDay();
  if (cache?.day === day) return cache;
  let next: Stored = { day, counts: {} };
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(KEY) : null;
    const kept = raw ? (JSON.parse(raw) as Stored) : null;
    if (kept?.day === day && kept.counts && typeof kept.counts === "object") next = kept;
  } catch {
    /* unreadable: start the day afresh */
  }
  cache = next;
  return next;
}

export const countKey = (moment: MomentId, id: number): string => `${moment}:${id}`;

/** One more time; pressing a finished dua starts it over. */
export function countDua(moment: MomentId, id: number, target: number): void {
  const s = read();
  const key = countKey(moment, id);
  const had = s.counts[key] ?? 0;
  cache = { day: s.day, counts: { ...s.counts, [key]: had >= target ? 0 : had + 1 } };
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

export const getCounts = (): Record<string, number> => read().counts;

export function useDuaCounts(): Record<string, number> {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
    getCounts,
    () => NONE,
  );
}
