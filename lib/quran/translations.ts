// What the verses mean, in the reader's language. English comes with the text
// itself (lib/quran/data); Swedish and Somali are The Noble Qur'an
// Encyclopedia's, word for word as they publish them (scripts/build-translations.py).

import type { Surah } from "./types";
import VERSIONS from "./translations/versions.json";

export type Lang = "en" | "sv" | "so";

export interface Translation {
  id: Lang;
  /** The language, in the language. */
  label: string;
  /** Who made it, as it must be named wherever the text is shown on its own. */
  by: string;
}

export const TRANSLATIONS: Translation[] = [
  { id: "en", label: "English", by: "Saheeh International" },
  { id: "sv", label: "Svenska", by: `Rowwad Translation Center, QuranEnc.com, version ${VERSIONS.sv.version}` },
  { id: "so", label: "Soomaali", by: `Abdullah Hasan Yaqoub, QuranEnc.com, version ${VERSIONS.so.version}` },
];
export const translationOf = (lang: Lang): Translation => TRANSLATIONS.find((t) => t.id === lang) ?? TRANSLATIONS[0];
export const isLang = (x: unknown): x is Lang => TRANSLATIONS.some((t) => t.id === x);

/** One verse: the text, and the translator's notes when there are any. */
export type Meaning = [text: string, notes?: string];

/** The surah with its verses in `lang`. English is already there. */
export async function withTranslation(surah: Surah, lang: Lang): Promise<Surah> {
  if (lang === "en") return surah;
  const rows = (await (lang === "sv" ? import(`./translations/sv/${surah.number}.json`) : import(`./translations/so/${surah.number}.json`))).default as Meaning[];
  return { ...surah, ayat: surah.ayat.map((a) => ({ ...a, translation: rows[a.number - 1][0], notes: rows[a.number - 1][1], lang })) };
}
