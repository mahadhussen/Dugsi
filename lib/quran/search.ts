// Finding anything in the Quran from one box: a place ("2:255", "page 440",
// "juz 30"), a surah by name, or remembered words in Arabic, in Latin letters or
// in the translation. Pure: no DOM, no loading (that is find-index.ts).

import { boneArabic, foldArabic, foldLatin } from "@/lib/dua/search";
import { modernSpelling } from "@/lib/follow/spelling";
import { SURAHS, type SurahMeta } from "./index";
import { JUZ } from "./juz";
import { PAGE_COUNT, pageStart } from "./layout";

const ARABIC = /[\u0621-\u064a\u0671-\u06d3]/;

/** Eastern Arabic digits as ASCII ones. */
const digits = (s: string) => s.replace(/[\u0660-\u0669\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) & 0xf));

// ---------------------------------------------------------------------------
// Surah names

const LEAD = /^(?:surah|sura|surat|suurah|suurat|suurada|سورة|سوره)(?:\s+|$)/i;
const ARTICLE = /^(?:al|an|ar|as|at|ad|az|ash|adh|ath)[\s-]+/i;

/** A surah name without its article, however its sounds are spelled. */
function nameKey(s: string): string {
  return foldLatin(s.trim().replace(ARTICLE, ""))
    .replace(/q/g, "k")
    .replace(/[^a-z]/g, "")
    .replace(/(.)\1+/g, "$1")
    .replace(/h$/, "");
}
const arabicName = (s: string) => foldArabic(s).replace(/^ال/, "").replace(/\s/g, "");

/** The surahs a name (or number) points at: names that begin so come first. */
export function matchSurahs(query: string): SurahMeta[] {
  const q = digits(query.trim()).replace(LEAD, "").trim();
  if (!q) return [];
  if (/^\d+$/.test(q)) return SURAHS.filter((s) => s.id === Number(q));
  const arabic = ARABIC.test(q);
  const asked = arabic ? arabicName(q) : nameKey(q);
  if (asked.length < 2) return SURAHS.filter((s) => s.nameArabic === q);
  const ranked: [number, SurahMeta][] = [];
  for (const s of SURAHS) {
    const name = arabic ? arabicName(s.nameArabic) : nameKey(s.transliteration);
    const rank = name === asked ? 0 : name.startsWith(asked) ? 1 : asked.length >= 3 && name.includes(asked) ? 2 : -1;
    if (rank >= 0) ranked.push([rank, s]);
  }
  return ranked.sort((a, b) => a[0] - b[0] || a[1].id - b[1].id).map((r) => r[1]);
}

// ---------------------------------------------------------------------------
// Places

export type Goto =
  | { type: "verse"; surah: number; ayah: number }
  | { type: "surah"; surah: number; ayah: 1 }
  | { type: "page"; page: number; surah: number; ayah: number }
  | { type: "juz"; juz: number; surah: number; ayah: number };

const verseAt = (surah: number, ayah: number): Goto[] =>
  surah >= 1 && surah <= 114 && ayah >= 1 && ayah <= SURAHS[surah - 1].ayahCount ? [{ type: "verse", surah, ayah }] : [];
const surahAt = (surah: number): Goto[] => (surah >= 1 && surah <= 114 ? [{ type: "surah", surah, ayah: 1 }] : []);
const pageAt = (page: number): Goto[] => (page >= 1 && page <= PAGE_COUNT ? [{ type: "page", page, ...pageStart(page) }] : []);
const juzAt = (juz: number): Goto[] => (juz >= 1 && juz <= JUZ.length ? [{ type: "juz", juz, surah: JUZ[juz - 1][0], ayah: JUZ[juz - 1][1] }] : []);

/** The places a query names by number. Numbers that do not exist give none. */
export function parseGoto(query: string): Goto[] {
  const q = digits(query).trim().toLowerCase().replace(/\s+/g, " ").replace(LEAD, "");
  if (!q) return [];
  let m: RegExpMatchArray | null;
  if ((m = q.match(/^(?:page|pg|p|sida|sidan|bog|bogga|صفحة|صفحه)\.? ?(\d+)$/))) return pageAt(Number(m[1]));
  if ((m = q.match(/^(?:juz['’]?|jus|juzu|jusu|para|الجزء|جزء) ?(\d+)$/))) return juzAt(Number(m[1]));
  if ((m = q.match(/^(\d+)(?: ?[:.\/] ?| | ?(?:verse|vers|v|ayah|ayat|aya|aayad)\.? ?)(\d+)(?: ?[-–] ?\d+)?$/))) return verseAt(Number(m[1]), Number(m[2]));
  if (/^\d+$/.test(q)) {
    const n = Number(q);
    return [...surahAt(n), ...pageAt(n), ...juzAt(n)];
  }
  // A surah's name and a verse number: "al-mulk 5".
  if ((m = q.match(/^(\D+?)(?: ?: ?| (?:verse |vers |v |ayah |ayat |aya |aayad )?)(\d+)(?: ?[-–] ?\d+)?$/))) {
    const found = matchSurahs(m[1]);
    const asked = ARABIC.test(m[1]) ? arabicName(m[1]) : nameKey(m[1]);
    const exact = found.filter((s) => (ARABIC.test(m![1]) ? arabicName(s.nameArabic) : nameKey(s.transliteration)) === asked);
    const one = exact.length === 1 ? exact[0] : found.length === 1 ? found[0] : undefined;
    return one ? verseAt(one.id, Number(m[2])) : [];
  }
  return [];
}

/** Verses known by a name of their own. Only the generally accepted ones. */
const NAMED: { title: string; surah: number; ayah: number; also: string[] }[] = [
  { title: "Ayat al-Kursi", surah: 2, ayah: 255, also: ["ayatul kursi", "ayat ul kursi", "kursi", "throne verse", "verse of the throne", "tronversen", "آية الكرسي"] },
  { title: "Ayat an-Nur", surah: 24, ayah: 35, also: ["ayatun nur", "ayat al-nur", "verse of light", "light verse", "ljusversen", "آية النور"] },
];
const calledKey = (s: string) => (ARABIC.test(s) ? foldArabic(s).replace(/\s/g, "") : foldLatin(s).replace(/[^a-z]/g, ""));

export function namedVerses(query: string): { title: string; surah: number; ayah: number }[] {
  const asked = calledKey(query);
  if (asked.length < 5) return [];
  return NAMED.filter((n) => [n.title, ...n.also].some((a) => calledKey(a).startsWith(asked))).map(({ title, surah, ayah }) => ({ title, surah, ayah }));
}

// ---------------------------------------------------------------------------
// The index

export interface VerseRow {
  surah: number;
  ayah: number;
  /** The Uthmani text, as shown. */
  arabic: string;
  /** Latin letters; not every language has its own. */
  translit?: string;
  translation: string;
  notes?: string;
}

/** A stretch of a shown text, [start, end). */
export type Range = [start: number, end: number];

export interface Hit {
  row: VerseRow;
  /** Higher is closer to what was typed. */
  score: number;
  arabic: Range[];
  translit: Range[];
  translation: Range[];
}

/** One word of a shown text and the ways it may be typed. */
interface Token {
  start: number;
  end: number;
  forms: string[];
}
/** The words of a verse run together, so that a space more or less is no matter. */
interface Run {
  text: string;
  from: number[];
  to: number[];
  tokens: Token[];
}
interface Entry {
  row: VerseRow;
  words: Token[];
  /** Every form of every word, to pass over a verse that cannot match. */
  hay: string;
  latinHay: string;
  bones: Run;
  latin: Token[];
  sounds: Run;
}
export interface SearchIndex {
  entries: Entry[];
}

/**
 * What the dua search's folding does not know about the Uthmani script: a dagger
 * alif on an alif maqsura inside a word is an alif (ءَاتَىٰنِۦَ), a small yeh
 * with a vowel is a yeh, the small high noon is a noon, and a hamza with no seat
 * is written above the line.
 */
const uthmani = (s: string) =>
  s
    .normalize("NFC")
    .replace(/\u0649\u0670(?=[\u064b-\u065f\u06d6-\u06ed]*\p{L})/gu, "ا")
    .replace(/\u06e6(?=[\u064b-\u0652])/g, "ي")
    .replace(/\u06e8/g, "ن");

const letters = (s: string) => s.replace(/[^\p{L}]/gu, "").replace(/ءا/g, "ا");
/**
 * The few places where the Quran writes a word with other letters than a phone
 * does, each given as the phone writes it.
 */
const OTHERWISE: [found: RegExp, typed: (w: string) => string[]][] = [
  // رَءَا is رأى, and تَرَٰٓءَا is تراءى.
  [/ر[\u0640\u064b-\u065f\u0670]*ءَا$/, (w) => [w.replace(/ءَا$/, "اي"), modernSpelling(w).replace(/ءَا$/, "ءي")]],
  // أَقۡصَا is أقصى, طَغَا is طغى.
  [/(?:ق\u06e1?\u064e?صَ|طَغَ)ا$/, (w) => [w.replace(/ا$/, "ى")]],
  // وَمَلَإِيْهِۦ is وملئه.
  [/مَلَإِي/, (w) => [w.replace(/َإِي\u0652?/, "ئِ")]],
  // إِۦلَٰفِهِمۡ is إيلافهم.
  [/إِ\u06e6/, (w) => [modernSpelling(w.replace("\u06e6", "ي"))]],
  // وَأَلَّوِ is وأن لو.
  [/^وَأَلَّوِ$/, () => ["وأنلو"]],
];

/** The word as written with vowels taken off: with and without the dagger alif spelled out. */
function arabicForms(word: string): string[] {
  const w = uthmani(word);
  const forms = [letters(foldArabic(w))];
  if (w.includes("\u0670") || w.includes("\u06e7")) forms.push(letters(foldArabic(modernSpelling(w))));
  // The Quran writes one lam where a phone writes two: ٱلَّيۡل / الليل.
  if (/ٱلَّ[\u064b-\u065f\u0670]*[يتـ]/.test(w)) forms.push(...forms.map((f) => f.replace("ال", "الل")));
  for (const [found, typed] of OTHERWISE) if (found.test(w)) forms.push(...typed(w).map((x) => letters(foldArabic(x))));
  return [...new Set(forms)];
}
const bone = (word: string) => letters(boneArabic(uthmani(word)));
const sound = (word: string) =>
  // An article that takes the next letter's sound is still the article: r-raḥmāni.
  foldLatin(word.replace(/^(sh|th|dh|[lrtdznsṣḍṭẓ])-/i, "al"))
    .replace(/[^a-z]/g, "")
    .replace(/(.)\1+/g, "$1");

/** Lower case, apostrophes and hyphens gone; å, ä and ö kept. */
const plain = (word: string) => word.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const bare = (word: string) => word.normalize("NFD").replace(/\p{M}/gu, "");

const ARABIC_WORD = /\S+/g;
const LATIN_WORD = /[\p{L}\p{M}\p{N}ʿʾ]+(?:['’‘`-][\p{L}\p{M}\p{N}ʿʾ]+)*/gu;

function tokens(text: string, pattern: RegExp, forms: (word: string) => string[]): Token[] {
  const out: Token[] = [];
  for (const m of text.matchAll(pattern)) {
    const f = forms(m[0]).filter(Boolean);
    if (f.length) out.push({ start: m.index, end: m.index + m[0].length, forms: f });
  }
  return out;
}

/** A doubled letter counts once, also where two words meet. */
function run(list: Token[]): Run {
  let text = "";
  const from: number[] = [];
  const to: number[] = [];
  for (const t of list) {
    const w = t.forms[0];
    const shared = text !== "" && text[text.length - 1] === w[0];
    from.push(shared ? text.length - 1 : text.length);
    text += shared ? w.slice(1) : w;
    to.push(text.length);
  }
  return { text, from, to, tokens: list };
}

const hayOf = (list: Token[]) => list.map((t) => t.forms.join(" ")).join(" ");

/** Turns verses into entries, a stretch at a time if wanted. */
export function indexer(): (rows: VerseRow[]) => SearchIndex["entries"] {
  // The same words come back all through the book: fold each only once.
  const once = (fold: (word: string) => string[]) => {
    const seen = new Map<string, string[]>();
    return (word: string) => {
      let f = seen.get(word);
      if (!f) seen.set(word, (f = fold(word)));
      return f;
    };
  };
  const exact = once(arabicForms);
  const skeleton = once((w) => [bone(w)]);
  const latin = once((w) => {
    const p = plain(w);
    return [...new Set([p, bare(p)])];
  });
  const sounds = once((w) => [sound(w)]);
  return (rows) =>
    rows.map((row) => {
      const words = tokens(row.arabic, ARABIC_WORD, exact);
      const said = tokens(row.translation, LATIN_WORD, latin);
      return {
        row,
        words,
        hay: hayOf(words),
        bones: run(tokens(row.arabic, ARABIC_WORD, skeleton)),
        latin: said,
        latinHay: hayOf(said),
        sounds: run(tokens(row.translit ?? "", LATIN_WORD, sounds)),
      };
    });
}

export const buildIndex = (rows: VerseRow[]): SearchIndex => ({ entries: indexer()(rows) });

// ---------------------------------------------------------------------------
// Matching

/** Small words written together with the word they stand before. */
const ARABIC_PREFIX = /^[وفبكلسأايي]{1,3}$/;
/** The article and its small words, as transliteration writes them. */
const SOUND_PREFIX = /^(?:ua|fa|bi|li|ka)?(?:a?l|a)?$/;
const NO_PREFIX = /^$/;

interface Found {
  /** Every word whole, with nothing in front. */
  whole: boolean;
  first: number;
  last: number;
}

/**
 * The asked words one after another. All but the last must be whole words; the
 * last may be the beginning of one. One written word may hold several typed
 * ones (يَٰقَوۡمِ for يا قوم).
 */
function phrase(list: Token[], asked: string[], prefix: RegExp): Found | null {
  const from = (i: number, j: number): { whole: boolean; last: number } | null => {
    const t = list[i];
    if (!t) return null;
    let best: { whole: boolean; last: number } | null = null;
    let q = "";
    for (let k = j; k < asked.length && k < j + 3; k++) {
      q += asked[k];
      const last = k === asked.length - 1;
      for (const f of t.forms) {
        let at = f === q || (last && f.startsWith(q)) ? 0 : -1;
        if (at < 0 && j === 0) {
          const p = f.indexOf(q, 1);
          if (p > 0 && prefix.test(f.slice(0, p)) && (last || p + q.length === f.length)) at = p;
        }
        if (at < 0) continue;
        const whole = at === 0 && f.length === q.length;
        const rest = last ? { whole: true, last: i } : from(i + 1, k + 1);
        if (rest && (!best || (whole && rest.whole))) best = { whole: whole && rest.whole, last: rest.last };
      }
    }
    return best;
  };
  let found: Found | null = null;
  for (let i = 0; i < list.length; i++) {
    const m = from(i, 0);
    if (m && (!found || (m.whole && !found.whole))) found = { ...m, first: i };
    if (found?.whole) break;
  }
  return found;
}

/** Every asked word somewhere, in any order: the words that were met. */
function loose(list: Token[], asked: string[], prefix: RegExp): number[] | null {
  const met = new Set<number>();
  for (const q of asked) {
    let any = false;
    list.forEach((t, i) => {
      const is = t.forms.some((f) => {
        if (f.startsWith(q)) return true;
        const p = f.indexOf(q, 1);
        return p > 0 && prefix.test(f.slice(0, p));
      });
      if (is) {
        met.add(i);
        any = true;
      }
    });
    if (!any) return null;
  }
  return [...met].sort((a, b) => a - b);
}

/** The asked letters in the run of a verse, at the best place they stand. */
function within(r: Run, asked: string, prefix: RegExp, midWord: boolean, typed: number): (Found & { rank: number }) | null {
  let best: (Found & { rank: number }) | null = null;
  for (let p = r.text.indexOf(asked); p >= 0; p = r.text.indexOf(asked, p + 1)) {
    let first = 0;
    while (first + 1 < r.from.length && r.from[first + 1] <= p) first++;
    let last = first;
    while (last + 1 < r.to.length && r.to[last] < p + asked.length) last++;
    // One typed word is never pieced together out of two written ones.
    if (last - first >= typed) continue;
    const starts = r.from[first] === p || prefix.test(r.text.slice(r.from[first], p));
    const whole = r.from[first] === p && r.to[last] === p + asked.length;
    const rank = whole ? 3 : starts ? 2 : midWord ? 1 : 0;
    if (rank && (!best || rank > best.rank)) best = { rank, whole, first, last };
  }
  return best;
}

const span = (list: Token[], m: { first: number; last: number }): Range[] => [[list[m.first].start, list[m.last].end]];
const each = (list: Token[], at: number[]): Range[] => at.map((i) => [list[i].start, list[i].end]);
const hit = (row: VerseRow, score: number, on: Partial<Pick<Hit, "arabic" | "translit" | "translation">>): Hit => ({
  row,
  score,
  arabic: [],
  translit: [],
  translation: [],
  ...on,
});

function findArabic(index: SearchIndex, query: string): Hit[] {
  const typed = query.split(/\s+/).filter((w) => ARABIC.test(w));
  const words = typed.map((w) => arabicForms(w)[0]).filter(Boolean);
  if (words.join("").length < 2) return [];
  const bones = run(tokens(typed.join(" "), ARABIC_WORD, (w) => [bone(w)])).text;
  const article = words[0].startsWith("ال") && words[0].length > 3;
  const exact: Hit[] = [];
  const rest: Entry[] = [];
  for (const e of index.entries) {
    // Every typed word stands inside some written form, or neither a phrase nor
    // loose words can be here.
    const may = words.every((w) => e.hay.includes(w));
    const m = may ? phrase(e.words, words, ARABIC_PREFIX) : null;
    if (m) exact.push(hit(e.row, m.whole ? 7 : 6, { arabic: span(e.words, m) }));
    else rest.push(e);
  }
  const hits = exact;
  // Two letters without alif and hamza say too little ("له" is what is left of
  // الله): they count only when the word as written is nowhere.
  const useBones = bones.length >= 3 || (bones.length === 2 && exact.length === 0);
  for (const e of rest) {
    const m = useBones ? within(e.bones, bones, ARABIC_PREFIX, bones.length >= 5, words.length) : null;
    // A typed article must be in the written word: without its alifs النار
    // would otherwise be found in لَنَرَىٰكَ.
    const written = m && e.bones.tokens[m.first];
    if (m && written && (!article || /ال|لل/.test(foldArabic(e.row.arabic.slice(written.start, written.end))))) {
      hits.push(hit(e.row, m.rank + 2, { arabic: span(e.bones.tokens, m) }));
      continue;
    }
    if (words.length < 2 || !words.every((w) => e.hay.includes(w))) continue;
    const at = loose(e.words, words, ARABIC_PREFIX);
    if (at) hits.push(hit(e.row, 1, { arabic: each(e.words, at) }));
  }
  return hits;
}

function findLatin(index: SearchIndex, query: string): Hit[] {
  const words = [...query.matchAll(LATIN_WORD)].map((m) => plain(m[0])).filter(Boolean);
  if (words.join("").length < 2) return [];
  // "ar-rahman" and "as-sabr" are written with the article whole.
  const spoken = query.toLowerCase().replace(/\ba(t|d|r|z|s|n|sh|th|dh)[- ](?=\1)/g, "al ");
  const heard = run(tokens(spoken, LATIN_WORD, (w) => [sound(w)])).text;
  const useSounds = heard.length >= 4;
  const hits: Hit[] = [];
  for (const e of index.entries) {
    const may = words.every((w) => e.latinHay.includes(w));
    const said = may ? phrase(e.latin, words, NO_PREFIX) : null;
    if (said) {
      hits.push(hit(e.row, said.whole ? 6 : 5, { translation: span(e.latin, said) }));
      continue;
    }
    const m = useSounds ? within(e.sounds, heard, SOUND_PREFIX, false, Infinity) : null;
    if (m) {
      hits.push(hit(e.row, m.whole ? 4 : 3, { translit: span(e.sounds.tokens, m) }));
      continue;
    }
    if (words.length < 2 || !may) continue;
    const at = loose(e.latin, words, NO_PREFIX);
    if (at) hits.push(hit(e.row, 2, { translation: each(e.latin, at) }));
  }
  return hits;
}

/** Verses holding the words, closest first and in the book's order among equals. */
export function searchVerses(index: SearchIndex, query: string, limit = 30): { total: number; hits: Hit[] } {
  const q = query.trim();
  const hits = ARABIC.test(q) ? findArabic(index, q) : findLatin(index, q);
  hits.sort((a, b) => b.score - a.score); // stable: the book's order stays
  return { total: hits.length, hits: hits.slice(0, limit) };
}
