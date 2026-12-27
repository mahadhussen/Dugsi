// Judges tajweed from the sound. Pure: the model has already written down, for
// every 20 ms, how likely each sign is (sound-text.ts); this decides.
//
// The model never judges. For each place a rule applies, two questions are put
// to the same stretch of sound: how well does the right reading explain it, and
// how well does the reading where the rule is broken? Only when the mistake
// wins clearly AND the sound was too short in the reciter's own counts is
// anything said (limits.ts). In doubt it is silent.
//
// What is not judged: four counts against five or six, "too long", the madd at
// a stop, heavy and light letters, and where in the mouth a letter is formed.
// Masters differ too much, or the model cannot hear it (WORKLOG.md).

import { ctcAlign, ctcNll, greedy, type LogProbs } from "@/lib/follow/ctc";
import { LIMITS, MAX_DIFFERENCE, type SoundRule } from "./limits";
import { BLANK, expectedSound, signIds, signText, type Expected, type SoundWord, type Unit } from "./sound-text";

export const FRAME_S = 0.02;
/** Signs on each side of a rule that are weighed with it. */
const MARGIN_SIGNS = 8;
const LONG = new Set("اۦۥ");
const SHORT_VOWELS = "َُِ";

export interface SoundFinding {
  word: number;
  rule: SoundRule;
  /** How much better the mistake explains the sound (nats). */
  margin: number;
  /** How long it was held, in the reciter's own counts. */
  counts: number | null;
}

/** One rule at one place, as weighed. */
export interface Weighed extends SoundFinding {
  start: number;
  end: number;
  seconds: number | null;
  broken: boolean;
}

export interface VowelWeighed {
  word: number;
  /** Which of the word's sounds, counted from its first sign. */
  at: number;
  want: string;
  heard: string;
  margin: number;
}

export interface SoundHearing {
  findings: SoundFinding[];
  /** Every place that could be judged, broken or not. */
  judged: Weighed[];
  vowels: VowelWeighed[];
  /** Seconds per count, from the reciter's own natural madds. */
  count: number | null;
  /** Words after which the reciter stopped. */
  stops: number[];
  expected: Expected;
  /** What the model heard. */
  heard: string;
  difference: number;
}

export interface JudgeOptions {
  /** The reciter's chosen munfasil. At two counts it is not judged. */
  munfasil: 2 | 4;
  /** Seconds per count from earlier in the recitation, when this piece has too
   *  few natural madds of its own. */
  count?: number | null;
  /** Words that were not heard as written, or cut off: nothing is said of them. */
  unsure?: ReadonlySet<number>;
}

const RULE: Partial<Record<Unit["kind"], SoundRule>> = {
  madd2: "madd_natural",
  munfasil: "madd_munfasil",
  muttasil: "madd_muttasil",
  lazim: "madd_lazim",
  ghunnah: "ghunnah",
  idgham_ghunnah: "idgham_ghunnah",
  ikhfa: "ikhfa",
  iqlab: "iqlab",
  ikhfa_shafawi: "ikhfa_shafawi",
  qalqalah: "qalqalah",
  shadda: "shaddah",
  idgham: "idgham",
};

const nll = (lp: LogProbs, text: string) => ctcNll(lp, signIds(text), BLANK);

function slice(lp: LogProbs, from: number, to: number): LogProbs {
  return { frames: to - from, vocab: lp.vocab, data: lp.data.subarray(from * lp.vocab, to * lp.vocab) };
}

/** What stands there when the rule is kept: any of these will do. */
function kept(kind: Unit["kind"], c: string, now: string): string[] {
  if (kind === "madd2" || kind === "ikhfa") return [c.repeat(2), c.repeat(3)];
  if (kind === "munfasil" || kind === "muttasil" || kind === "lazim") return [c.repeat(4), c.repeat(5), c.repeat(6)];
  return [now];
}

/** What a reciter who breaks the rule is heard to say instead. */
function broken(kind: Unit["kind"], c: string): string[] {
  switch (kind) {
    case "madd2":
    case "qalqalah":
      return [""];
    case "munfasil":
    case "muttasil":
    case "lazim":
      return [c.repeat(2), ""];
    case "ghunnah":
      return [c, c.repeat(2), c.repeat(3)];
    case "ikhfa":
      return ["ن", "نن", "ننن"];
    case "iqlab":
      return ["ن", "ننن"];
    case "ikhfa_shafawi": // a meem before baa, said with the lips closed
      return ["م"];
    case "idgham_ghunnah":
      return [c === "ن" ? "ن" : `ن${c}`, c];
    case "shadda":
      return [c];
    case "idgham":
      return [`ن${c}`];
    default:
      return []; // a madd at a stop: every length is right
  }
}

interface Aligned {
  first: number[];
  last: number[];
}

/** The frames and signs round signs [a, b), or null when they do not fit. */
function around(lp: LogProbs, text: string, at: Aligned, a: number, b: number) {
  const from = Math.max(0, a - MARGIN_SIGNS);
  const to = Math.min(text.length, b + MARGIN_SIGNS);
  const f = from === 0 ? Math.max(0, at.first[0] - 15) : at.first[from];
  const g = to === text.length ? Math.min(lp.frames, at.last[text.length - 1] + 25) : at.first[to];
  if (g - f < to - from + 2) return null;
  return { sound: slice(lp, f, g), before: text.slice(from, a), after: text.slice(b, to) };
}

/** How much better the broken rule explains the sound than the kept one. */
function marginOf(lp: LogProbs, x: Expected, at: Aligned, u: Unit): number | null {
  const c = x.text[u.start];
  const wrong = broken(u.kind, c);
  if (!wrong.length) return null;
  const w = around(lp, x.text, at, u.start, u.end);
  if (!w) return null;
  const best = (list: string[]) => Math.min(...list.map((s) => nll(w.sound, w.before + s + w.after)));
  const right = best(kept(u.kind, c, x.text.slice(u.start, u.end)));
  const m = right - best(wrong);
  return Number.isNaN(m) ? null : m;
}

/** Seconds from where the sound begins (a madd with its short vowel) to the
 *  next sound; null for the last one, whose end nobody can tell. */
function secondsOf(x: Expected, at: Aligned, u: Unit): number | null {
  if (u.end >= x.text.length) return null;
  const s = u.start;
  const from = s > 0 && LONG.has(x.text[s]) && SHORT_VOWELS.includes(x.text[s - 1]) ? s - 1 : s;
  return (at.first[u.end] - at.first[from]) * FRAME_S;
}

function median(list: number[]): number {
  const s = [...list].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** The reciter's own count: half of the middle natural madd. */
function countOf(x: Expected, at: Aligned): { seconds: number | null; from: number } {
  const d = x.units
    .filter((u) => u.kind === "madd2" && !u.atStop)
    .map((u) => secondsOf(x, at, u))
    .filter((s): s is number => s !== null && s > 0.08 && s < 2);
  return { seconds: d.length ? median(d) / 2 : null, from: d.length };
}

/** Letters to change, add or remove to turn one text into the other. */
function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next.push(Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)));
    row = next;
  }
  return row[b.length];
}

/** Quiet frames between two words that make a stop worth trying. */
const PAUSE_FRAMES = 6;
/** How much better the sound must fit with the stop than without. */
const STOP_MARGIN = 3;

/**
 * Where the reciter stopped. A stop must explain the sound better than running
 * on does, and better than running on with another last vowel: otherwise a
 * wrong ending would pass as a stop, where the ending is silent.
 */
function findStops(lp: LogProbs, words: readonly SoundWord[], fixed: readonly number[]): number[] {
  const plain = { munfasil: 4, stop: 4 } as const;
  const run = expectedSound(words, fixed, plain);
  const at = ctcAlign(lp, signIds(run.text), BLANK);
  if (!at) return [];
  const without = nll(lp, run.text);
  const found: { k: number; gain: number }[] = [];
  for (let k = 0; k < words.length - 1; k++) {
    const [from, to] = run.spans[k];
    if (fixed.includes(k) || to === 0 || to >= run.text.length) continue;
    if (at.first[to] - at.last[to - 1] <= PAUSE_FRAMES && !words[k].tanwin) continue;
    let rival = without;
    for (let i = to - 1; i >= Math.max(to - 5, from); i--) {
      if (!SHORT_VOWELS.includes(run.text[i])) continue;
      for (const v of SHORT_VOWELS) if (v !== run.text[i]) rival = Math.min(rival, nll(lp, run.text.slice(0, i) + v + run.text.slice(i + 1)));
      break;
    }
    const stopped = nll(lp, expectedSound(words, [...fixed, k], plain).text);
    if (rival - stopped <= STOP_MARGIN) continue;
    const before = found[found.length - 1];
    // Two neighbours that explain the same pause: the better one.
    if (before && k - before.k === 1) {
      if (without - stopped > before.gain) found[found.length - 1] = { k, gain: without - stopped };
    } else found.push({ k, gain: without - stopped });
  }
  return found.map((f) => f.k);
}

/** What was recited, judged; null when the sound does not fit the text. */
export function judgeSound(lp: LogProbs, words: readonly SoundWord[], opts: JudgeOptions): SoundHearing | null {
  if (!words.length || lp.frames < 5) return null;
  // The stored forms do not run from one verse into the next.
  const verseEnds = words.flatMap((w, k) => (w.last && k < words.length - 1 ? [k] : []));
  const stops = [...verseEnds, ...findStops(lp, words, verseEnds)];
  let expected: Expected | null = null;
  let best = Infinity;
  for (const munfasil of [2, 4] as const)
    for (const stop of [2, 4] as const) {
      const x = expectedSound(words, stops, { munfasil, stop });
      const v = nll(lp, x.text);
      if (v < best) [best, expected] = [v, x];
    }
  if (!expected) return null;
  const heard = signText(greedy(lp, BLANK));
  const difference = distance(expected.text, heard) / expected.text.length;
  if (difference > MAX_DIFFERENCE) return null;
  const at = ctcAlign(lp, signIds(expected.text), BLANK);
  if (!at) return null;

  // Two verses in one piece: the pieces are cut at the pauses, so the reciter
  // ran on, or nearly. Then the last word does not end as at a stop, and the
  // stored sounds do not say how it does sound: the words that meet are left.
  const unsure = new Set(opts.unsure);
  for (const k of verseEnds) unsure.add(k).add(k + 1);

  const own = countOf(expected, at);
  const count = own.from >= 2 ? own.seconds : opts.count ?? null;
  const judged: Weighed[] = [];
  for (const u of expected.units) {
    const rule = RULE[u.kind];
    if (!rule || unsure.has(u.word)) continue;
    // Chosen at two counts: both lengths are right, so there is nothing to judge.
    if (rule === "madd_munfasil" && opts.munfasil === 2) continue;
    const limit = LIMITS[rule];
    const margin = marginOf(lp, expected, at, u);
    const seconds = secondsOf(expected, at, u);
    const counts = seconds !== null && count ? seconds / count : null;
    if (margin === null || (limit.counts !== null && counts === null)) continue;
    judged.push({
      word: u.word,
      rule,
      margin,
      counts,
      seconds,
      start: u.start,
      end: u.end,
      broken: margin > limit.margin && (limit.counts === null || counts! < limit.counts),
    });
  }
  return {
    findings: judged.filter((j) => j.broken).map(({ word, rule, margin, counts }) => ({ word, rule, margin, counts })),
    judged,
    vowels: weighVowels(lp, expected, at, unsure),
    count,
    stops: expected.stops,
    expected,
    heard,
    difference,
  };
}

/** Each short vowel against the other two. One that begins a long vowel
 *  belongs to the madd and is left out. */
function weighVowels(lp: LogProbs, x: Expected, at: Aligned, unsure: ReadonlySet<number>): VowelWeighed[] {
  const out: VowelWeighed[] = [];
  for (let i = 0; i < x.text.length; i++) {
    const c = x.text[i];
    if (!SHORT_VOWELS.includes(c) || LONG.has(x.text[i + 1])) continue;
    const word = x.spans.findIndex(([a, b]) => a <= i && i < b);
    if (word < 0 || unsure.has(word)) continue;
    const w = around(lp, x.text, at, i, i + 1);
    if (!w) continue;
    const right = nll(w.sound, w.before + c + w.after);
    let heard = "";
    let least = Infinity;
    for (const v of SHORT_VOWELS) {
      if (v === c) continue;
      const n = nll(w.sound, w.before + v + w.after);
      if (n < least) [least, heard] = [n, v];
    }
    out.push({ word, at: i - x.spans[word][0], want: c, heard, margin: right - least });
  }
  return out;
}
