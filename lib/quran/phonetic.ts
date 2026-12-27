// How each word of the Quran sounds, in the tajweed model's signs, from
// public/sounds/{surah}.json (see lib/tajweed/sound-text.ts). Fetched, not
// bundled: 13 MB in all, and only the surah being recited is needed.

import { soundWords, type PhoneticForms, type SoundWord } from "@/lib/tajweed/sound-text";
import type { Ayah } from "./types";

/** The sound of each word of the verses, in order, from their surah's file;
 *  null for the words of a verse that is not judged. */
export function soundsOf(ayat: readonly Ayah[], surah: PhoneticForms[][]): (SoundWord | null)[] {
  return ayat.flatMap((a) => {
    const words = a.words.map((w) => w.uthmani);
    const verse = surah[a.number - 1];
    return (verse && soundWords(words, verse)) ?? words.map(() => null);
  });
}

/** The same, fetched. Rejects when the file cannot be reached. */
export async function loadSoundWords(surah: number, ayat: readonly Ayah[]): Promise<(SoundWord | null)[]> {
  const res = await fetch(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/sounds/${surah}.json`);
  if (!res.ok) throw new Error(`sounds ${surah}: ${res.status}`);
  return soundsOf(ayat, (await res.json()) as PhoneticForms[][]);
}
