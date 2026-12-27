// Every supplication in Hisn al-Muslim (Fortress of the Muslim), as built by
// scripts/dua/build.mjs from the source's own text. Nothing here is typed by
// hand in the app: to change a dua, change the build and run it again.

import data from "./data.json";
import meta from "./chapters.json";

export interface DuaText {
  name: string;
  /** Lines are separated by \n when the dua has several parts. */
  ar: string;
  tr: string;
  en: string;
  /** The part of the recording that reads this text, in seconds. To 0 = to the end. */
  clip?: [number, number];
}

export interface Dua extends DuaText {
  /** The number in Hisn al-Muslim, 1 to 267. Also names the recording. */
  id: number;
  /** Chapter, 1 to 132. */
  ch: number;
  /** "guide" is advice or a narration: nothing to recite. */
  kind: "say" | "guide";
  /** How many times it is said. */
  rep: number;
  /** Set when the count is not one number for the whole dua. */
  how?: string;
  note?: string;
  /** Verses this dua consists of, [surah, from, to]. */
  quran?: [number, number, number][];
  /** The recording also reads the narration the words come from. */
  narrated?: boolean;
  /** The evening wording, where the evening has one of its own. */
  evening?: DuaText & {
    /** What the recording reads: this wording, the morning's then this one's change, or only the morning's. */
    voice: "own" | "both" | "morning";
  };
}

export interface DuaChapter {
  n: number;
  title: string;
  /** The book's own heading. */
  ar: string;
  topic: string;
  words: string;
}

export const DUAS = data as unknown as Dua[];
export { TOPICS } from "./topics";
export const CHAPTERS: DuaChapter[] = meta.chapters;

const byId = new Map(DUAS.map((d) => [d.id, d]));
const chapterByN = new Map(CHAPTERS.map((c) => [c.n, c]));

export const getDua = (id: number): Dua | undefined => byId.get(id);
export const chapterOf = (d: Dua): DuaChapter => chapterByN.get(d.ch)!;

/** The words to show: evening wording when the evening list asks for it. */
export const textOf = (d: Dua, evening: boolean): DuaText => (evening && d.evening ? d.evening : d);

/** The recording on hisnmuslim.com, streamed from there and never re-hosted. */
export const duaAudioUrl = (id: number): string => `https://www.hisnmuslim.com/audio/ar/${id}.mp3`;
