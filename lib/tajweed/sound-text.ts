// What a recitation should sound like, written in the tajweed model's own
// signs: a long vowel once per count (اااا is a madd of four), ں for a hidden
// noon, ۾ for a hidden meem, ڇ for the bounce of qalqalah.
//
// Every word of the Quran is stored ready-made in up to four forms, because a
// word sounds different where the reciter begins or stops (public/sounds,
// built with quran-transcript, MIT). Put together breath by breath they give
// exactly what that program writes for the whole breath: 37,416 random
// breaths compared, no difference.

/** The model's signs; a sign's id is its place here plus one (0 is the blank). */
export const SIGNS = [..."ءبتثجحخدذرزسشصضطظعغفقكلمنهوياۦۥَُِ۪ـٲڇں۾ؙۜ"];
const ID = new Map(SIGNS.map((c, i) => [c, i + 1]));
export const BLANK = 0;
export const signIds = (text: string): number[] => [...text].map((c) => ID.get(c)!);
export const signText = (ids: readonly number[]): string => ids.map((i) => SIGNS[i - 1] ?? "").join("");

type Kind = "madd2" | "munfasil" | "muttasil" | "lazim" | "aared" | "leen" | "ghunnah" | "idgham_ghunnah" | "ikhfa" | "iqlab" | "ikhfa_shafawi" | "qalqalah" | "shadda" | "idgham";
/** The sound of a word, and where in it a rule lies: [rule, from, to). */
type Form = [string, [Kind, number, number][]];

/** A word as stored: in the middle of a breath, where the reciter stops, where
 *  a breath begins, and alone. A verse's first word has no `b` or `e`, its
 *  last no `s`: there the middle form is the one. */
export interface PhoneticForms {
  m: Form;
  s?: Form;
  b?: Form;
  e?: Form;
}

export interface SoundWord {
  forms: PhoneticForms;
  /** First and last word of its verse. */
  first: boolean;
  last: boolean;
  /** Ends in tanwin, whose n melts into the next word: a stop there is silent. */
  tanwin: boolean;
}

export interface Unit {
  kind: Kind;
  /** Signs [start, end) of the text. */
  start: number;
  end: number;
  word: number;
  /** The word is the last of its breath. */
  atStop: boolean;
}

export interface Expected {
  text: string;
  units: Unit[];
  /** Signs [from, to) of each word. */
  spans: [number, number][];
  /** Words after which the reciter stops, the last one included. */
  stops: number[];
}

/** Lengths that are free to choose: madd munfasil, and the madd at a stop. */
export interface Lengths {
  munfasil: 2 | 4;
  stop: 2 | 4;
}

function formOf(w: SoundWord, begins: boolean, ends: boolean): Form {
  if (begins && ends) return (w.first ? (w.last ? w.forms.m : w.forms.s) : w.forms.e) ?? w.forms.m;
  if (begins) return (w.first ? w.forms.m : w.forms.b) ?? w.forms.m;
  if (ends) return (w.last ? w.forms.m : w.forms.s) ?? w.forms.m;
  return w.forms.m;
}

/** How many times a sign is written when its madd is held for two counts. */
const SHORT: Partial<Record<Kind, number>> = { aared: 2, leen: 1, munfasil: 2 };

/** The sound of the words when the reciter stops after `stops` (and at the end). */
export function expectedSound(words: readonly SoundWord[], stops: readonly number[], lengths: Lengths): Expected {
  const last = words.length - 1;
  const ends = new Set([...stops, last]);
  const units: Unit[] = [];
  const spans: [number, number][] = [];
  let text = "";
  words.forEach((w, k) => {
    const atStop = ends.has(k);
    const [sound, marks] = formOf(w, k === 0 || ends.has(k - 1), atStop);
    const from = text.length;
    let copied = 0;
    for (const [kind, a, b] of marks) {
      text += sound.slice(copied, a);
      const start = text.length;
      const short = lengths[kind === "munfasil" ? "munfasil" : "stop"] === 2 ? SHORT[kind] : undefined;
      text += short ? sound[a].repeat(short) : sound.slice(a, b);
      units.push({ kind, start, end: text.length, word: k, atStop });
      copied = b;
    }
    text += sound.slice(copied);
    spans.push([from, text.length]);
  });
  return { text, units, spans, stops: [...ends].sort((a, b) => a - b) };
}

const TANWIN = /[\u064b-\u064d\u08f0-\u08f2\u0657\u065e\u0656].{0,3}$/u;

/** A verse's words, ready to judge; null where the stored forms and Dugsi's
 *  text are divided into words differently (six verses): they are not judged. */
export function soundWords(uthmani: readonly string[], forms: readonly PhoneticForms[]): SoundWord[] | null {
  if (uthmani.length !== forms.length) return null;
  return forms.map((f, i) => ({ forms: f, first: i === 0, last: i === forms.length - 1, tanwin: TANWIN.test(uthmani[i]) }));
}
