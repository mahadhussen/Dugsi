// One verse on its own: what the verse sheet shows, what is copied and what
// goes on a shared picture. No React and no DOM. The Arabic is the string from
// the text itself, never rebuilt, so not one character can change.

import { fatiha } from "./fatiha";
import { surahMeta, type Ayah, type Surah } from "./index";
import { translationOf, withTranslation, type Lang } from "./translations";
import { nextRef, prevRef, type Ref } from "../listen-engine";

export interface VerseContent {
  surah: number;
  verse: number;
  lang: Lang;
  arabic: string;
  translit?: string;
  translation: string;
  /** The translator's notes, when there are any. */
  notes?: string;
  /** Who translated, as it is named wherever the text stands on its own. */
  by: string;
}

interface RawVerse {
  text: string;
  translit?: string;
  translation?: string;
}

/** Al-Fatiha is not in ./data: it lives in fatiha.ts. */
async function rawVerse(surah: number, verse: number): Promise<RawVerse> {
  if (surah === 1) {
    const a = fatiha.ayat[verse - 1];
    return { text: a.words.map((w) => w.uthmani).join(" "), translit: a.translit, translation: a.translation };
  }
  const data = (await import(`./data/${surah}.json`)).default as unknown as { verses: RawVerse[] };
  return data.verses[verse - 1];
}

/** The English of Al-Fatiha in fatiha.ts is not Saheeh International's wording,
 *  so their name must not be put on it. */
export function creditFor(surah: number, lang: Lang): string {
  return surah === 1 && lang === "en" ? "English translation, translator not recorded" : translationOf(lang).by;
}

export async function loadVerse(surah: number, verse: number, lang: Lang): Promise<VerseContent> {
  const meta = surahMeta(surah);
  if (!meta || verse < 1 || verse > meta.ayahCount) throw new Error(`No verse ${surah}:${verse}`);
  const raw = await rawVerse(surah, verse);
  const english: Ayah = { number: verse, words: [], translation: raw.translation };
  const [a] = (await withTranslation({ number: surah, ayat: [english] } as unknown as Surah, lang)).ayat;
  return {
    surah,
    verse,
    lang,
    arabic: raw.text,
    translit: raw.translit,
    translation: a.translation ?? "",
    notes: a.notes,
    by: creditFor(surah, lang),
  };
}

/** "Al-Mulk 67:2" */
export function verseReference(surah: number, verse: number): string {
  return `${surahMeta(surah)?.transliteration ?? "Surah"} ${surah}:${verse}`;
}

/** What "Copy" puts on the clipboard. The notes follow their translation, so
 *  the [1] marks in it never point at nothing. */
export function copyText(c: VerseContent): string {
  return [c.arabic, c.translation, c.notes, `${verseReference(c.surah, c.verse)}\nTranslation: ${c.by}`].filter(Boolean).join("\n\n");
}

export function arabicNumber(n: number): string {
  return String(n).replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);
}

/** The verse after or before this one, across surahs; null at either end. */
export const nextVerse = (at: Ref): Ref | null => nextRef(at, false);
export const previousVerse = (at: Ref): Ref | null => prevRef(at);

/** The tafsir is not ours to ship (licences), so it is read on quran.com. */
export function tafsirUrl(surah: number, verse: number): string {
  return `https://quran.com/${surah}:${verse}/tafsirs/en-tafisr-ibn-kathir`;
}
