// The Quran as an open book: which pages lie open, and what turning does. One
// page on a phone; on a screen with room two, the odd one on the right.

import { PAGE_COUNT, isSegments, pageStart, type Page } from "./layout";
import type { Surah, Word } from "./types";

export type Across = 1 | 2;
export interface VerseRef {
  surah: number;
  verse: number;
}

/** The first of the pages that lie open when `page` is read. */
export const openAt = (page: number, across: Across): number => (across === 2 && page % 2 === 0 ? page - 1 : page);

/** The first page after turning, or null at either cover. 1 is onwards. */
export function turned(page: number, across: Across, way: 1 | -1): number | null {
  const next = openAt(page, across) + way * across;
  return next < 1 || next > PAGE_COUNT ? null : next;
}

/**
 * The verse the reader is at after turning to `page`: the first on it, or the
 * first of the surah they are in when that is on the page too (the last pages
 * carry three surahs each, and turning a page is not choosing another surah).
 */
export function arriveAt(page: number, pages: Page[], surah: number): VerseRef {
  const start = pageStart(page);
  if (start.surah === surah) return { surah, verse: start.ayah };
  const own = versesOn(pages).find((v) => v.surah === surah);
  return own ?? { surah: start.surah, verse: start.ayah };
}

/** Every verse that begins on these pages, in order. */
export function versesOn(pages: Page[]): VerseRef[] {
  const out: VerseRef[] = [];
  for (const page of pages) for (const line of page) if (isSegments(line)) for (const [surah, verse, from] of line) if (from === 0 && !out.some((v) => v.surah === surah && v.verse === verse)) out.push({ surah, verse });
  return out;
}

/** Every word printed on these pages, in order. */
export function wordsOn(pages: Page[], texts: Map<number, Surah>): Word[] {
  const out: Word[] = [];
  for (const page of pages) for (const line of page) if (isSegments(line)) for (const [surah, verse, from, to] of line) out.push(...(texts.get(surah)?.ayat[verse - 1]?.words.slice(from, to) ?? []));
  return out;
}
