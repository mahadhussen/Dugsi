// Where the reader is right now (surah + verse), shared with the top bar so it
// can show "Chapter At-Tin · Chapter 95 | Verse 4" and offer prev/next.

import { useSyncExternalStore } from "react";

export interface ReaderPosition {
  surah: number;
  verse: number;
  /** Page of the printed Madinah mushaf, when known. */
  page?: number;
}

/** Where the reader last was, kept on the device so the book opens there. */
export interface Place extends ReaderPosition {
  page: number;
}
const PLACE_KEY = "dugsi:place:v1";
let place: Place | null | undefined;
let saving: ReturnType<typeof setTimeout> | null = null;

export function getPlace(): Place | null {
  if (place !== undefined) return place;
  place = null;
  try {
    const p = JSON.parse(localStorage.getItem(PLACE_KEY) ?? "null") as Partial<Place> | null;
    const ok = (n: unknown, max: number): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= max;
    if (p && ok(p.surah, 114) && ok(p.verse, 286) && ok(p.page, 604)) place = { surah: p.surah, verse: p.verse, page: p.page };
  } catch {
    /* no storage */
  }
  return place;
}

/** Where the reader last was in this surah, if that is the one last read. */
export function placeIn(surah: number): number | undefined {
  const p = getPlace();
  return p?.surah === surah ? p.verse : undefined;
}

/** The reader scrolled or was read to this verse (not merely opened the surah). */
export function rememberPlace(surah: number, verse: number, page: number): void {
  const p = getPlace();
  if (p && p.surah === surah && p.verse === verse) return;
  place = { surah, verse, page };
  if (saving) return;
  saving = setTimeout(() => {
    saving = null;
    try {
      localStorage.setItem(PLACE_KEY, JSON.stringify(place));
    } catch {
      /* no storage */
    }
  }, 400);
}

let current: ReaderPosition = { surah: 1, verse: 1, page: 1 };
const listeners = new Set<() => void>();

export function setReaderPosition(surah: number, verse: number, page?: number): void {
  if (current.surah === surah && current.verse === verse && (page === undefined || current.page === page)) return;
  current = { surah, verse, page: page ?? current.page };
  listeners.forEach((l) => l());
}

export function getReaderPosition(): ReaderPosition {
  return current;
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

const SERVER: ReaderPosition = { surah: 1, verse: 1, page: 1 };

export function useReaderPosition(): ReaderPosition {
  return useSyncExternalStore(subscribe, getReaderPosition, () => SERVER);
}
