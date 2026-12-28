// What the reader is set to: the surah, an optional verse range to practise,
// and whether we are listening or reciting. Chosen on the home page, used on
// the Quran page, remembered on the device.

import { useSyncExternalStore } from "react";

export type Mode = "listen" | "recite";
export interface Range {
  from: number;
  to: number;
}
export interface Reading {
  surah: number;
  range: Range | null;
  mode: Mode;
  /** The verse asked for (a search, a bookmark, a mistake to practise). It is
   *  forgotten as soon as the reader has moved on to another. */
  verse?: number;
  /** Counts the times a verse was asked for, so the same one can be asked for again. */
  jump?: number;
}

const KEY = "dugsi:reading:v1";
const listeners = new Set<() => void>();
let cache: Reading | null = null;

function storage(): Storage | null {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

function read(): Reading {
  if (cache) return cache;
  let r: Reading = { surah: 1, range: null, mode: "listen" };
  try {
    const raw = storage()?.getItem(KEY);
    if (raw) {
      const j = JSON.parse(raw) as Partial<Reading>;
      if (typeof j.surah === "number" && j.surah >= 1 && j.surah <= 114) r.surah = j.surah;
      if (j.mode === "listen" || j.mode === "recite") r.mode = j.mode;
    }
  } catch {
    /* ignore */
  }
  cache = r;
  return r;
}

function write(next: Reading): void {
  cache = next;
  try {
    storage()?.setItem(KEY, JSON.stringify({ surah: next.surah, mode: next.mode }));
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

export function getReading(): Reading {
  return read();
}

export function setReading(patch: Partial<Reading>): void {
  const cur = read();
  const next = { ...cur, ...patch };
  if (patch.verse) next.jump = (cur.jump ?? 0) + 1;
  if (patch.surah !== undefined && patch.surah !== cur.surah && patch.range === undefined) next.range = null;
  write(next);
}

// The last jump the page has made. Each is made once: coming back to the page,
// or switching between listening and reciting, does not make it again.
let landed = 0;
export function jumpPending(): boolean {
  const r = read();
  return !!r.verse && (r.jump ?? 0) > landed;
}
export function jumpLanded(): void {
  landed = read().jump ?? 0;
}

/** The reader is at this verse now, so an earlier one asked for is history. */
export function movedOn(surah: number, verse: number): void {
  const r = read();
  if (r.verse && r.surah === surah && r.verse !== verse && !jumpPending()) write({ ...r, verse: undefined });
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

const SERVER: Reading = { surah: 1, range: null, mode: "listen" };

export function useReading(): Reading {
  return useSyncExternalStore(subscribe, read, () => SERVER);
}
