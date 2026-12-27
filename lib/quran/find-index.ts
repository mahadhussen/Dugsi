// All of the Quran's text, loaded once and only when somebody starts to type.
// Nothing is copied: the rows are read from the text the app already ships. Each
// folder becomes a single chunk ("lazy-once"), not one request per surah.

import { fatiha } from "./fatiha";
import { SURAHS } from "./index";
import { indexer, type SearchIndex, type VerseRow } from "./search";
import type { Lang, Meaning } from "./translations";

interface RawSurah {
  verses: { n: number; text: string; translit?: string; translation?: string }[];
}

async function surahText(id: number): Promise<VerseRow[]> {
  if (id === 1)
    return fatiha.ayat.map((a) => ({
      surah: 1,
      ayah: a.number,
      arabic: a.words.map((w) => w.uthmani).join(" "),
      translit: a.translit,
      translation: a.translation ?? "",
    }));
  const mod = await import(/* webpackChunkName: "quran-find-text", webpackMode: "lazy-once" */ `./data/${id}.json`);
  return (mod.default as RawSurah).verses.map((v) => ({
    surah: id,
    ayah: v.n,
    arabic: v.text,
    translit: v.translit,
    translation: v.translation ?? "",
  }));
}

async function meanings(id: number, lang: "sv" | "so"): Promise<Meaning[]> {
  const mod =
    lang === "sv"
      ? await import(/* webpackChunkName: "quran-find-sv", webpackMode: "lazy-once" */ `./translations/sv/${id}.json`)
      : await import(/* webpackChunkName: "quran-find-so", webpackMode: "lazy-once" */ `./translations/so/${id}.json`);
  return mod.default as Meaning[];
}

let text: Promise<VerseRow[]> | null = null;
const indexes = new Map<Lang, Promise<SearchIndex>>();

/** Every verse in order, with the English that comes with the text. */
function allText(): Promise<VerseRow[]> {
  text ??= Promise.all(SURAHS.map((s) => surahText(s.id)))
    .then((surahs) => surahs.flat())
    .catch((e) => {
      text = null; // a later try may succeed
      throw e;
    });
  return text;
}

/** Indexed a few hundred verses at a time, so that typing goes on meanwhile. */
async function indexed(rows: VerseRow[]): Promise<SearchIndex> {
  const add = indexer();
  const entries: SearchIndex["entries"] = [];
  for (let i = 0; i < rows.length; i += 400) {
    entries.push(...add(rows.slice(i, i + 400)));
    await new Promise((next) => setTimeout(next));
  }
  return { entries };
}

async function load(lang: Lang): Promise<SearchIndex> {
  const rows = await allText();
  if (lang === "en") return indexed(rows);
  const translated = await Promise.all(SURAHS.map((s) => meanings(s.id, lang)));
  return indexed(
    rows.map((r) => {
      const [translation, notes] = translated[r.surah - 1][r.ayah - 1];
      return { ...r, translation, notes };
    }),
  );
}

/** The search index for one translation language, built once. */
export function loadIndex(lang: Lang): Promise<SearchIndex> {
  let index = indexes.get(lang);
  if (!index) {
    index = load(lang).catch((e) => {
      indexes.delete(lang);
      throw e;
    });
    indexes.set(lang, index);
  }
  return index;
}
