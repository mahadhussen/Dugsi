// How each word of the Quran sounds, in the tajweed model's signs, from
// lib/quran/phonetic/{surah}.json (see lib/tajweed/sound-text.ts).

import { soundWords, type PhoneticForms, type SoundWord } from "@/lib/tajweed/sound-text";

/** A surah's sound words, verse by verse; null for a verse that is not judged.
 *  `verses` are Dugsi's own words of the same surah. */
export async function loadSoundWords(surah: number, verses: readonly (readonly string[])[]): Promise<(SoundWord[] | null)[]> {
  const mod = await import(`./phonetic/${surah}.json`);
  const forms = mod.default as PhoneticForms[][];
  return verses.map((words, i) => (forms[i] ? soundWords(words, forms[i]) : null));
}
