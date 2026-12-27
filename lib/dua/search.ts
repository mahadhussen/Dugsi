// Finding a dua. Works on Arabic with or without vowel signs, on
// transliteration however people spell it ("subhanallah", "subhaan Allaah"),
// and on English or Swedish everyday words ("resa", "sleep", "ångest").

import { DUAS, TOPICS, chapterOf, type Dua } from "./index";

/** Lower case, no accents, and one spelling for sounds written several ways. */
export function foldLatin(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[ʿʾ'’‘`]/g, "")
    .replace(/oo|ou/g, "u")
    .replace(/ee/g, "i")
    .replace(/dh|th/g, "d")
    .replace(/o/g, "u")
    .replace(/e/g, "i")
    .replace(/(.)\1+/g, "$1");
}

/** Bare letters: no vowel signs, one alef, one ya. */
export function foldArabic(s: string): string {
  return s
    .normalize("NFC")
    .replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي");
}

const isArabic = (s: string) => /[\u0600-\u06ff]/.test(s);
const words = (s: string) => s.split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** Words people add that say nothing about which dua they mean. */
const FILLER = new Set(words(foldLatin("dua duas duaa duaas dhikr zikr adhkar the a an for to of in on when before after what say i you my do and för när jag vid efter innan om att en ett på min")));

/** Names people know a dua by that stand nowhere in its text. */
const KNOWN_AS: Record<number, string> = {
  28: "sana thana",
  53: "durood ibrahim",
  74: "istikhara vägledning",
  79: "sayyidul istighfar syndernas förlåtelse",
  97: "taawwudh skydd protection",
  124: "yunus jonah whale val",
  128: "hasbunallah hasbiyallah",
  153: "kalima shahada",
};
for (const id of [71, 75, 100]) KNOWN_AS[id] = "ayatul kursi throne tronversen";
for (const id of [70, 76, 99]) KNOWN_AS[id] = "qul kul three quls surah ikhlas falaq nas";

interface Entry {
  dua: Dua;
  /** Title words, then everything else, folded. */
  title: string[];
  tags: string[];
  body: string[];
  /** Transliteration without any gaps, for "alhamdulillah" typed as one word. */
  run: string;
  ar: string;
  arRun: string;
}

let index: Entry[] | null = null;
function entries(): Entry[] {
  if (index) return index;
  const topic = new Map(TOPICS.map((t) => [t.id, t.title]));
  index = DUAS.map((dua) => {
    const c = chapterOf(dua);
    const ar = foldArabic(`${dua.ar} ${dua.evening?.ar ?? ""}`);
    const tr = `${dua.tr} ${dua.evening?.tr ?? ""}`;
    return {
      dua,
      title: words(foldLatin(`${dua.name} ${c.title}`)),
      tags: words(foldLatin(`${c.words} ${topic.get(c.topic)} ${KNOWN_AS[dua.id] ?? ""} ${dua.id}`)),
      body: words(foldLatin(`${dua.en} ${tr} ${dua.note ?? ""}`)),
      run: foldLatin(tr.replace(/[^\p{L}]/gu, "")),
      ar,
      arRun: ar.replace(/[^\u0621-\u064a]/g, ""),
    };
  });
  return index;
}

/** 0 = no match. Every word asked for must be found somewhere. */
function score(e: Entry, q: string[], latinRun: string): number {
  let sum = 0;
  for (const w of q) {
    const hit = (list: string[]) => (list.includes(w) ? 2 : list.some((x) => x.startsWith(w)) ? 1 : 0);
    // "maten", "resan": a tag with an ending on it still counts.
    const ended = e.tags.some((x) => x.length >= 3 && w.startsWith(x) && w.length - x.length <= 3) ? 5 : 0;
    const best = Math.max(hit(e.title) * 10, hit(e.tags) * 8, hit(e.body) * 2, ended);
    if (best === 0) {
      sum = 0;
      break;
    }
    sum += best;
  }
  // "subhanallahi wabihamdihi" against "Subhanal-lahi wabihamdih".
  if (latinRun.length >= 4 && e.run.includes(latinRun)) sum += 6;
  return sum;
}

/** Best matches first; the book's own order between equals. */
export function searchDuas(query: string, among: Dua[] = DUAS): Dua[] {
  const q = query.trim();
  if (!q) return among;
  const allowed = new Set(among.map((d) => d.id));
  const pool = entries().filter((e) => allowed.has(e.dua.id));
  if (isArabic(q)) {
    const run = foldArabic(q).replace(/[^\u0621-\u064a]/g, "");
    return run ? pool.filter((e) => e.arRun.includes(run)).map((e) => e.dua) : among;
  }
  const latin = foldLatin(q);
  const all = words(latin);
  const meant = all.filter((w) => !FILLER.has(w));
  if (meant.length === 0) return among;
  const latinRun = foldLatin(q.replace(/[^\p{L}]/gu, ""));
  return pool
    .map((e) => ({ e, s: score(e, meant, latinRun) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.e.dua.id - b.e.dua.id)
    .map((x) => x.e.dua);
}

