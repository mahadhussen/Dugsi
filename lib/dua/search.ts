// Finding a dua. Works on Arabic with or without vowel signs, on
// transliteration however people spell it ("subhanallah", "subhaan Allaah"),
// and on English or Swedish everyday words ("resa", "sleep", "ångest").

import { DUAS, TOPICS, chapterOf, type Dua } from "./index";
import { MOMENTS, type DuaMoment, type MomentId } from "./moments";

/** Lower case, no accents, and one spelling for sounds written several ways. */
export function foldLatin(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[ʿʾ'’‘`]/g, "")
    .replace(/oo|ou/g, "u")
    .replace(/ee/g, "i")
    .replace(/dh|th|z/g, "d")
    .replace(/y/g, "i")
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
const FILLER = new Set(words(foldLatin("dua duas duaa duaas dhikr zikr adhkar the a an for to of in on when before after what say i you my do and för när jag vid efter innan om att en ett på min al ul el")));
const FILLER_AR = new Set(["دعاء", "ادعيه", "اذكار", "ذكر", "بعد", "قبل", "عند", "صلاه", "في", "من"]);

/** Names people know a dua by that stand nowhere in its text. */
const KNOWN_AS: Record<number, string> = {
  28: "sana thana",
  32: "tahajjud qiyam nattbön night prayer",
  53: "durood ibrahim",
  74: "istikhara vägledning",
  79: "sayyidul istighfar syndernas förlåtelse",
  97: "taawwudh skydd protection",
  124: "yunus jonah whale val",
  128: "hasbunallah hasbiyallah",
  145: "föräldrar parents",
  146: "onda ögat evil eye barn",
  153: "kalima shahada",
  160: "föräldrar parents",
  244: "onda ögat evil eye",
};
for (const id of [71, 75, 100]) KNOWN_AS[id] = "ayatul kursi throne tronversen";
for (const id of [70, 76, 99]) KNOWN_AS[id] = "qul kul three quls surah ikhlas falaq nas";

/** The same in Arabic, already folded. */
const KNOWN_AR: Record<number, string> = { 53: "الصلاه الابراهيميه", 74: "الاستخاره", 79: "سيد الاستغفار", 118: "القنوت" };
for (const id of [71, 75, 100]) KNOWN_AR[id] = "ايه الكرسي";
for (const id of [70, 76, 99]) KNOWN_AR[id] = "المعوذات الاخلاص الفلق الناس";

/** What people call the times of day, in Swedish, English and Arabic. */
const TIME_WORDS: Record<MomentId, [string, string]> = {
  waking: ["vakna vaknar uppvaknande wake waking", "الاستيقاظ"],
  "after-fajr": ["fajr subh sobh gryning dawn efter morgonbön", "الفجر الصبح"],
  morning: ["morgon morgonen morning sabah adkar", "الصباح"],
  "after-dhuhr": ["duhr duhur zuhr zuhur dhohr zohr middag middagsbön noon", "الظهر"],
  "after-asr": ["asr eftermiddag eftermiddagen afternoon", "العصر"],
  evening: ["kväll kvällen evening masa masaa adkar", "المساء"],
  "after-maghrib": ["maghrib magrib solnedgång sunset", "المغرب"],
  "after-isha": ["isha ishaa kvällsbön nattbön", "العشاء"],
  sleep: ["sova sömn läggdags natt sleep bed night", "النوم"],
};

interface Entry {
  dua: Dua;
  /** Title words, then everything else, folded. */
  title: string[];
  tags: string[];
  body: string[];
  /** Transliteration without any gaps, for "alhamdulillah" typed as one word. */
  run: string;
  /** The same without vowels: people hear those differently. */
  bones: string;
  arRun: string;
  arTags: string[];
}

const boneless = (s: string) => s.replace(/[aiu]/g, "");

let index: Entry[] | null = null;
function entries(): Entry[] {
  if (index) return index;
  const topic = new Map(TOPICS.map((t) => [t.id, t.title]));
  index = DUAS.map((dua) => {
    const c = chapterOf(dua);
    const ar = foldArabic(`${dua.ar} ${dua.evening?.ar ?? ""}`);
    const tr = `${dua.tr} ${dua.evening?.tr ?? ""}`;
    const run = foldLatin(tr.replace(/[^\p{L}]/gu, ""));
    const at = MOMENTS.filter((m) => m.ids.includes(dua.id));
    return {
      dua,
      title: words(foldLatin(`${dua.name} ${c.title}`)),
      tags: words(foldLatin(`${c.words} ${topic.get(c.topic)} ${KNOWN_AS[dua.id] ?? ""} ${at.map((m) => TIME_WORDS[m.id][0]).join(" ")} ${dua.id}`)),
      body: words(foldLatin(`${dua.en} ${tr} ${dua.note ?? ""}`)),
      run,
      bones: boneless(run),
      arRun: ar.replace(/[^\u0621-\u064a]/g, ""),
      arTags: words(foldArabic(`${KNOWN_AR[dua.id] ?? ""} ${at.map((m) => TIME_WORDS[m.id][1]).join(" ")}`)),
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
  // "astaghfirullah wa atubu ilaih" against "astaghfirul-laha wa-atoobu ilayh".
  else if (sum === 0 && boneless(latinRun).length >= 6 && e.bones.includes(boneless(latinRun))) sum += 3;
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
    if (!run) return among;
    const asked = words(foldArabic(q)).filter((w) => !FILLER_AR.has(w));
    const named = (e: Entry) => asked.length > 0 && asked.every((w) => e.arTags.some((t) => t === w || t === `ال${w}`));
    return pool.filter((e) => named(e) || e.arRun.includes(run)).map((e) => e.dua);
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


/** The times of day a search asks for: "dua efter duhur", "أذكار الصباح". */
export function searchMoments(query: string): DuaMoment[] {
  if (isArabic(query)) {
    const asked = words(foldArabic(query)).filter((w) => !FILLER_AR.has(w));
    return MOMENTS.filter((m) => asked.length > 0 && asked.every((w) => words(foldArabic(TIME_WORDS[m.id][1])).some((t) => t === w || t === `ال${w}`)));
  }
  const asked = words(foldLatin(query)).filter((w) => !FILLER.has(w) && w.length >= 3);
  return MOMENTS.filter((m) => asked.length > 0 && asked.every((w) => words(foldLatin(`${m.title} ${TIME_WORDS[m.id][0]}`)).some((t) => t.startsWith(w))));
}
