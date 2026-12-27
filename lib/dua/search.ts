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
    .replace(/(\D)\1+/g, "$1");
}

/** Bare letters: no vowel signs, one alef, one ya. */
export function foldArabic(s: string): string {
  return s
    .normalize("NFKC")
    .replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي");
}

/**
 * The letters every spelling of a word shares. The Quran writes ٱلسَّمَٰوَٰتِ and
 * ءَاتِنَا where a phone writes السماوات and آتنا, so alef, hamza and doubled
 * letters are left out.
 */
export function boneArabic(s: string): string {
  return foldArabic(s.normalize("NFKC").replace(/\u0648\u0670/g, "").replace(/[\u06e7\u06e8]/g, "ي").replace(/[أإآٱؤئء]/g, ""))
    .replace(/ا/g, "")
    .replace(/(.)\1+/g, "$1");
}

const isArabic = (s: string) => /[\u0600-\u06ff]/.test(s);
const words = (s: string) => s.split(/[^\p{L}\p{N}\p{M}]+/u).filter(Boolean);

/** Words people add that say nothing about which dua they mean. */
const FILLER = new Set(words(foldLatin("dua duas duaa duaas dhikr zikr adhkar the a an for to of on when what how say i you my do and can cant cannot not över för när jag vid inför om att en ett på min mina mitt al ul el medan under med mot till av från i den det de som är vad ska man säga säger be ber läsa kan inte har någon gå går supplication supplications from with during against at by is it me go goes going went get gets getting someone somebody somebodys take takes taking ta tar sig mig dig vi we our us han hon he she känns feels feel")));
/** Compounds: "morgonadhkar", "resedua", "kvällsbön". */
const TAILS = /^(.{3,}?)s?(?:adkar|dikr|dikir|duan|duur|dua|bunin|bun)$/;
/** The endings a word may have beyond the one looked for, as foldLatin writes them. */
const ENDING = /^(?:a|an|ans|ar|arna|i|ir|irna|ur|urna|r|n|na|ns|in|ins|it|its|s|is|id|d|di|t|at|ad|ing|ings|andi|indi)$/;
const FILLER_AR = new Set(words(foldArabic("ماذا أقول دعاء الدعاء أدعية ذكر الذكر أذكار الأذكار عند في من إلى على ما يقول يقال أن إذا لمن أو هو له به يفعل كيف حين فضل صلى عليه وسلم و")));

/** Names people know a dua by that stand nowhere in its text. */
const KNOWN_AS: Record<number, string> = {
  28: "sana thana",
  32: "tahajjud qiyam nattbön night prayer",
  53: "durood ibrahim",
  74: "istikhara vägledning",
  79: "sayyidul istighfar syndernas förlåtelse",
  61: "jannah helvete helvetet hell hellfire jahannam",
  64: "jannah helvete helvetet hell hellfire jahannam",
  73: "kunskap knowledge rizq försörjning plugga studera studying skola school",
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
for (const id of [70, 76, 99]) KNOWN_AS[id] = "qul kul three quls surah ikhlas falaq nas svart magi sihr black magic";

/** The same in Arabic. */
const KNOWN_AR: Record<number, string> = { 53: "الصلاه الابراهيميه", 74: "الاستخاره", 79: "سيد الاستغفار", 118: "القنوت" };
for (const id of [71, 75, 100]) KNOWN_AR[id] = "ايه الكرسي";
for (const id of [70, 76, 99]) KNOWN_AR[id] = "المعوذات الاخلاص الفلق الناس";

/** What people call the times of day, in Swedish, English and Arabic. */
const TIME_WORDS: Record<MomentId, [string, string]> = {
  waking: ["vakna vaknar uppvaknande wake waking", "الاستيقاظ"],
  "after-fajr": ["fajr subh sobh gryning dawn", "الفجر الصبح"],
  morning: ["morgon morgonen morning sabah adkar", "الصباح"],
  "after-dhuhr": ["duhr duhur zuhr zuhur dhohr zohr middag middagsbön noon", "الظهر"],
  "after-asr": ["asr eftermiddag eftermiddagen afternoon", "العصر"],
  evening: ["kväll kvällen evening masa masaa adkar", "المساء"],
  "after-maghrib": ["maghrib magrib solnedgång sunset", "المغرب"],
  "after-isha": ["isha ishaa", "العشاء"],
  sleep: ["sova sömn läggdags natt sleep bed night", "النوم"],
};

/** Which way: before or after eating, into or out of the mosque. */
type Way = "before" | "after" | "enter" | "leave" | "between" | "rise" | "toward" | "back" | "off";
const WAY_WORDS: Record<Way, string> = {
  before: "före innan before start starting starta startar börja börjar begin beginning قبل",
  after: "efter after end finished finishing färdig klar klart بعد عقب الفراغ انتهاء نهاية ختم",
  enter: "in into enter enters entering inträda komma kommer kom come comes coming arrive arriving دخول الدخول ادخل دخل",
  leave: "ut ur out lämna lämnar leave leaves leaving exit exiting خروج الخروج خرج",
  between: "mellan between بين",
  rise: "sig rising rise الرفع",
  toward: "väg way toward towards walking الذهاب",
  off: "av off نزع خلع",
  back: "tillbaka back returning return returned hemresa الرجوع العودة",
};
const wayOf = new Map((Object.entries(WAY_WORDS) as [Way, string][]).flatMap(([way, list]) => words(list).map((w) => [isArabic(w) ? foldArabic(w) : foldLatin(w), way] as const)));
/** The chapters that are about one way and not the other. */
const CHAPTER_WAY: Record<number, Way[]> = {
  1: ["after"], 5: ["off"], 6: ["enter"], 7: ["leave"], 8: ["before"], 9: ["after"], 10: ["leave"], 11: ["enter", "back"], 12: ["toward"], 13: ["enter"],
  14: ["leave"], 15: ["after"], 16: ["before"], 18: ["rise"], 20: ["between"], 24: ["before"], 25: ["after"], 28: ["before"], 33: ["after"], 44: ["after"],
  59: ["after"], 65: ["after"], 69: ["before"], 70: ["after"], 81: ["before"], 85: ["after"], 97: ["enter"], 98: ["enter"], 105: ["back"], 117: ["between"],
};
/** A way that also fits, but less: "efter toaletten" is on the way out. */
const ALSO_WAY: Record<number, Way> = { 6: "before", 7: "after", 14: "after", 18: "after", 24: "after", 105: "enter" };

/** An Arabic word without article, small words in front and endings. */
function stemArabic(word: string): string {
  let w = foldArabic(word).replace(/^[وفبك]?(?:لل|ال)(?=..)/, "").replace(/^ل(?=...)/, "");
  w = w.replace(/(?:ات|ون|ين|ان|ها|هم)$/, (x, at: number) => (at >= 3 ? "" : x)).replace(/[هيا]$/, (x, at: number) => (at >= 3 ? "" : x));
  return w;
}

interface Asked {
  arabic: boolean;
  /** The words that name something, fillers and ways taken out. */
  words: string[];
  ways: Set<Way>;
  /** Everything typed, without gaps: a line of the dua itself. */
  line: string;
  /** How many words that line has, and the last of them. */
  said: number;
  last: string;
}

function read(query: string): Asked {
  const arabic = isArabic(query);
  // Swedish words that would read as other ones without their dots: "ånger" as
  // anger, "klär" as klar (done), "dör" (dies) as dörr and door; "hem" as him;
  // "svårt" (difficult) as svart, black magic; "boss" as bus;
  // "resa sig" (get up) as a journey. "Hem" is also the way there, which "home" is not.
  const all = words(arabic ? foldArabic(query) : foldLatin(query.normalize("NFC").replace(/ånger/gi, "repentance").replace(/(?<!\p{L})klär(?!\p{L})/giu, "klä").replace(/(?<!\p{L})dör(?!\p{L})/giu, "död").replace(/\bresa (?:mig|sig)\b/gi, "rising").replace(/(?<!\p{L})svårt att(?!\p{L})/giu, " ").replace(/(?<!\p{L})svår(?:t|a|are|ast)?(?!\p{L})/giu, "difficult").replace(/\bg[eo]t(?:s|ting|ten)? up(?= from (?:the |my )?(?:ruk|bow))/gi, "rising").replace(/\bg[eo]t(?:s|ting|ten)? up\b/gi, "wake").replace(/\bboss(?:en)?\b/gi, "chef").replace(/(?<!\p{L})(?:går|gå|gått|gick) fel\b/giu, "wrong").replace(/(?<!\p{L})hem(?!\p{L})/giu, "back home")));
  const ways = new Set(all.flatMap((w) => wayOf.get(w) ?? []));
  if (ways.has("leave")) ways.delete("enter"); // "komma ut", "coming out of"
  if (ways.has("back")) ways.delete("enter"); // "komma tillbaka", "komma hem"
  if (arabic) {
    const meant = all.filter((w) => !FILLER_AR.has(w));
    const spoken = words(query).filter((w, i) => i > 0 || !FILLER_AR.has(foldArabic(w)));
    return { arabic, ways, words: meant.filter((w) => !wayOf.has(w)).map(stemArabic).filter(Boolean), line: spoken.map(boneArabic).join(""), said: spoken.length, last: foldArabic(spoken.at(-1) ?? "") };
  }
  const meant = all
    .filter((w) => !FILLER.has(w) && !wayOf.has(w))
    .map((w) => w.match(TAILS)?.[1] ?? w)
    .filter((w) => !FILLER.has(w));
  return { arabic, ways, words: meant, line: foldLatin(query.replace(/[^\p{L}]/gu, "")), said: all.length, last: all.at(-1) ?? "" };
}

/** "resan", "nyser", "maten": the same word with another ending. */
function sameStem(asked: string, tag: string): boolean {
  const stem = tag.length > 3 ? tag.replace(/[aiu]$/, "") : tag;
  return stem.length >= 3 && asked.startsWith(stem) && (asked === stem || ENDING.test(asked.slice(stem.length)));
}

/** A text without gaps, and where its words begin. */
interface Line {
  run: string;
  starts: Set<number>;
}
function line(parts: string[]): Line {
  const starts = new Set<number>();
  let run = "";
  for (const p of parts) {
    starts.add(run.length);
    run += p;
  }
  return { run, starts };
}
/** Whether a line is said here. A short one must be whole words. */
function says(l: Line, asked: string): boolean {
  if (!asked) return false;
  for (let i = l.run.indexOf(asked); i >= 0; i = l.run.indexOf(asked, i + 1)) {
    const ends = i + asked.length === l.run.length || l.starts.has(i + asked.length);
    if (asked.length >= 9 || (l.starts.has(i) && (ends || asked.length >= 6))) return true;
  }
  return false;
}

interface Entry {
  dua: Dua;
  /** Title words, then other names for the occasion, then the text itself. */
  title: string[];
  /** The titles again, one by one. */
  titles: string[][];
  tags: string[];
  /** The topic says a little: food is also fasting. */
  topic: string[];
  body: string[];
  spoken: Line;
  /** The same without vowels: people hear those differently. */
  bones: string;
  titleAr: string[];
  tagsAr: string[];
  spokenAr: Line;
  wordsAr: Set<string>;
}

const boneless = (s: string) => s.replace(/[aiu]/g, "");

let index: Entry[] | null = null;
function entries(): Entry[] {
  if (index) return index;
  const topic = new Map(TOPICS.map((t) => [t.id, t.title]));
  index = DUAS.map((dua) => {
    const c = chapterOf(dua);
    const tr = `${dua.tr} ${dua.evening?.tr ?? ""}`;
    const at = MOMENTS.filter((m) => m.ids.includes(dua.id));
    const afterPrayer = at.some((m) => m.id === "after-dhuhr") ? "prayer salah bön bönen الصلاة السلام" : "";
    const more = `${c.words} ${KNOWN_AS[dua.id] ?? ""} ${KNOWN_AR[dua.id] ?? ""} ${at.map((m) => TIME_WORDS[m.id].join(" ")).join(" ")} ${afterPrayer}`;
    const [latin, arabic] = [words(more).filter((w) => !isArabic(w)).join(" "), words(more).filter(isArabic)];
    const spoken = line(words(foldLatin(tr)));
    const titles = [dua.name, c.title].map((t) => words(foldLatin(t)).filter((w) => !FILLER.has(w) && !wayOf.has(w)));
    return {
      dua,
      title: titles.flat(),
      titles,
      tags: words(foldLatin(`${latin} ${dua.id}`)),
      topic: words(foldLatin(topic.get(c.topic) ?? "")),
      body: words(foldLatin(`${dua.en} ${tr} ${dua.note ?? ""}`)),
      spoken,
      bones: boneless(foldLatin(tr.replace(/[^\p{L}]/gu, ""))),
      titleAr: words(foldArabic(c.ar)).filter((w) => !FILLER_AR.has(w) && !wayOf.has(w)).map(stemArabic),
      tagsAr: arabic.map(stemArabic),
      wordsAr: new Set(words(foldArabic(`${dua.ar} ${dua.evening?.ar ?? ""}`))),
      spokenAr: line(words(`${dua.ar} ${dua.evening?.ar ?? ""}`.replace(/[\u0610-\u061a\u06d6-\u06dc\u06de-\u06e4\u06e9-\u06ed]/g, "")).map(boneArabic)),
    };
  });
  return index;
}

const best = (list: string[], w: string, whole: number, part: number) => (list.includes(w) ? whole : w.length > 0 && list.some((x) => x.startsWith(w)) ? part : 0);

/** How well one word names the occasion. */
function names(e: Entry, w: string, arabic: boolean): number {
  if (arabic) return Math.max(best(e.titleAr, w, 12, w.length > 1 ? 8 : 0), best(e.tagsAr, w, 18, w.length > 1 ? 8 : 0));
  const ended = e.tags.some((x) => sameStem(w, x)) || e.title.some((x) => sameStem(w, x)) ? 7 : 0;
  return Math.max(best(e.title, w, 12, 8), best(e.tags, w, 18, 8), best(e.topic, w, 6, 5), ended);
}

/** How much of the title was asked for: "النوم" is all of one title and part of another. */
function covers(e: Entry, asked: string[], arabic: boolean): number {
  const met = (t: string) => asked.some((w) => t === w || (!arabic && sameStem(w, t)));
  return Math.max(0, ...(arabic ? [e.titleAr] : e.titles).filter((t) => t.length > 0).map((t) => (10 * t.filter(met).length) / t.length));
}

/** Best matches first; the book's own order between equals. */
export function searchDuas(query: string, among: Dua[] = DUAS): Dua[] {
  const q = query.trim();
  if (!q) return among;
  // "svårt sjuk", "svår sorg": the illness or the grief comes first, and the dua
  // for what is difficult after it. An exam is what that dua itself is for.
  const asked = read(q);
  const subject = asked.words.filter((w) => w !== DIFFICULT);
  const tagged = subject.filter((w) => !NO_SUBJECT.has(w) && entries().some((e) => best(e.tags, w, 1, 0) > 0));
  const own = (d: { ch: number }) => d.ch === DIFFICULT_CHAPTER;
  if (subject.length < asked.words.length && tagged.length && !entries().some((e) => own(e.dua) && tagged.some((w) => best(e.tags, w, 1, 0) > 0)))
    return [...find(q, { ...asked, words: subject }, among).filter((d) => !own(d)), ...among.filter(own)];
  return find(q, asked, among);
}

const DIFFICULT = foldLatin("difficult");
const DIFFICULT_CHAPTER = 43;
/** Search words of a chapter that name no occasion beside "difficult". */
const NO_SUBJECT = new Set(words(foldLatin("thing person val")));

function find(q: string, asked: Asked, among: Dua[]): Dua[] {
  const allowed = new Set(among.map((d) => d.id));
  const pool = entries().filter((e) => allowed.has(e.dua.id));
  const { arabic, ways } = asked;
  // "zzz" is no word, however it folds.
  if (/^(.)\1{2,}$/u.test(q.toLowerCase())) return [];
  if (asked.words.length === 0 && ways.size === 0) return /[\p{L}\p{N}]/u.test(q) ? among : [];

  const rank = (points: (e: Entry) => number) =>
    pool
      .map((e) => ({ e, s: points(e) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s || a.e.dua.id - b.e.dua.id);
  /** 1 when it is what the chapter is about, less when it also fits, 0 when not. */
  const rightWay = (e: Entry) => ((CHAPTER_WAY[e.dua.ch] ?? []).some((w) => ways.has(w)) ? 1 : ways.has(ALSO_WAY[e.dua.ch]) ? 0.6 : 0);
  const list = (ranked: { e: Entry }[]) => ranked.map((x) => x.e.dua);

  // Only "efter" or "gå ut" so far: home first, then the rest.
  if (asked.words.length === 0) return list(rank((e) => (rightWay(e) ? (e.dua.ch === 10 || e.dua.ch === 11 ? 2 : 1) : 0)));

  // Asked for a time of day: what is said then comes first.
  const then = new Set(searchMoments(q).flatMap((m) => m.ids));
  // A way alone does not choose: "in the car" is not entering a town, which only
  // mentions one in its text.
  const extra = (e: Entry) => {
    const named = asked.words.some((w) => names(e, w, arabic) > 0);
    return covers(e, asked.words, arabic) + (then.has(e.dua.id) ? 20 : 0) + (CHAPTER_WAY[e.dua.ch] ? (named ? 40 * rightWay(e) || -4 : -4) : 0);
  };

  const strict = rank((e) => {
    let sum = 0;
    for (const w of asked.words) {
      const s = names(e, w, arabic) || (arabic ? 0 : best(e.body, w, 4, w.length > 2 ? 2 : 0));
      if (s === 0) {
        sum = 0;
        break;
      }
      sum += s;
    }
    if (sum > 0) sum += extra(e);
    // A line of the dua itself, in either script.
    if (arabic) {
      // One short word must be that very word: الهم is not اللهم.
      if (asked.said > 1) sum += says(e.spokenAr, asked.line) ? 30 : 0;
      else if (e.wordsAr.has(asked.last) || (asked.line.length >= 5 && says(e.spokenAr, asked.line))) sum += 1;
    } else if (asked.line.length >= 4 && says(e.spoken, asked.line)) sum += 6;
    else if (sum === 0 && boneless(asked.line).length >= 6 && e.bones.includes(boneless(asked.line))) sum += 3;
    return sum;
  });
  if (strict.length > 0 || asked.words.length < 2) return list(strict);

  // A whole sentence: the duas whose occasion most of it names. A word that few
  // occasions share says more than one that many do.
  const weight = asked.words.map((w) => Math.log((1 + entries().length) / (1 + entries().filter((e) => names(e, w, arabic) > 0).length)));
  const total = weight.reduce((a, b) => a + b, 0);
  const loose = rank((e) => {
    let share = 0;
    let sum = 0;
    asked.words.forEach((w, i) => {
      const s = names(e, w, arabic);
      if (s >= 7) {
        share += weight[i];
        sum += weight[i] * s;
      }
    });
    return share >= total * 0.3 ? sum + extra(e) : 0;
  });
  return list(loose.filter((x) => x.s >= loose[0].s / 2));
}

/** The times of day a search asks for: "dua efter duhur", "أذكار الصباح". */
export function searchMoments(query: string): DuaMoment[] {
  const { arabic, words: all } = read(query);
  // "dhuhr prayer" is asked for by its name.
  const asked = all.filter((w) => !(arabic ? ["صل"] : ["praiir", "salah", "bun", "bunin"]).includes(w) && w.length >= (arabic ? 2 : 3));
  if (asked.length === 0) return [];
  return MOMENTS.filter((m) => {
    const called = arabic ? words(TIME_WORDS[m.id][1]).map(stemArabic) : words(foldLatin(`${m.title} ${TIME_WORDS[m.id][0]}`)).filter((w) => !FILLER.has(w) && !wayOf.has(w));
    return asked.every((w) => called.some((t) => (arabic ? t === w : t.startsWith(w) || sameStem(w, t))));
  });
}
