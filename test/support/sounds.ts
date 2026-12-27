// The sounds of a surah's words, read from the file the site serves.
import { readFileSync } from "node:fs";
import { soundsOf } from "../../lib/quran/phonetic";
import type { Ayah } from "../../lib/quran/types";

export const readSoundWords = (surah: number, ayat: readonly Ayah[]) =>
  soundsOf(ayat, JSON.parse(readFileSync(new URL(`../../public/sounds/${surah}.json`, import.meta.url), "utf8")));
