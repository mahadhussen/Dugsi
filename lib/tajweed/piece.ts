// The tajweed judge on a whole attempt: which text words a piece of recitation
// was placed on, how those words should sound, and the pieces' answers put
// together. Pure; lib/listen/tajweed-pass.ts runs the model.

import type { LogProbs } from "@/lib/follow/ctc";
import type { PieceInput, PieceRecord } from "@/lib/follow/follower";
import { CLOSE } from "@/lib/follow/phonetic";
import { judgeSound, type Weighed } from "./judge";
import { HELD_BACK, type SoundRule } from "./limits";
import type { SoundWord } from "./sound-text";

/** A rule that was broken, on a word of the text. */
export interface TajweedRemark {
  refIndex: number;
  rule: SoundRule;
  /** How long it was held, in the reciter's own counts (null: not a length). */
  counts: number | null;
  margin: number;
}

export interface TajweedReport {
  remarks: TajweedRemark[];
  /** Every place that was judged, right or not. */
  places: { refIndex: number; rule: SoundRule }[];
}

/** One piece's answers, on text words. */
export interface PieceTajweed {
  /** Text words [from, to) the piece holds, judged or not. */
  span: [number, number];
  weighed: (Weighed & { refIndex: number })[];
  count: number | null;
}

export interface PieceSound {
  words: SoundWord[];
  /** The text word the first one is. */
  from: number;
  /** Words (from 0) whose sound is not certain to be what is written. */
  unsure: Set<number>;
}

/**
 * The words a piece was placed on, or null when it cannot be judged: not
 * placed, a verse without stored sounds, the opening formulas or added words
 * in the same breath. A word that was skipped or heard as something else makes
 * itself and its neighbours unsure: a rule is weighed with the letters round it.
 */
export function pieceSound(piece: PieceRecord, sounds: readonly (SoundWord | null)[]): PieceSound | null {
  const a = piece.align;
  if (piece.kind !== "aligned" || !a || !a.pairs.length || piece.formula.length) return null;
  if (a.extras.some((e) => e > 0 && e < piece.tokens.length - 1)) return null;
  const from = Math.min(...a.pairs.map((p) => p.ref));
  const to = Math.max(...a.pairs.map((p) => p.refEnd));
  const words = sounds.slice(from, to);
  if (words.length !== to - from || words.some((w) => !w)) return null;
  const right = new Set<number>();
  for (const p of a.pairs) if (p.sim >= CLOSE) for (let k = p.ref; k < p.refEnd; k++) right.add(k - from);
  const unsure = new Set<number>();
  for (let k = 0; k < words.length; k++) if (!right.has(k)) for (const n of [k - 1, k, k + 1]) unsure.add(n);
  // A word cut in two is stored whole: its missing sounds press on the next one.
  if (piece.input.cutStart) unsure.add(0).add(1);
  if (piece.input.cutEnd) unsure.add(words.length - 1).add(words.length - 2);
  return { words: words as SoundWord[], from, unsure };
}

/** Judge one piece. `count`: the reciter's tempo from the pieces before. */
export function judgePiece(lp: LogProbs, sound: PieceSound, munfasil: 2 | 4, count: number | null): PieceTajweed {
  const heard = judgeSound(lp, sound.words, { munfasil, count, unsure: sound.unsure });
  const weighed = heard?.judged.map((j) => ({ ...j, refIndex: sound.from + j.word })) ?? [];
  return { span: [sound.from, sound.from + sound.words.length], weighed, count: heard?.count ?? null };
}

/** Quiet between two pieces, in seconds, under which the cut may lie inside a
 *  word: the closed lips of a baa, a hamza, a long shaddah. A piece keeps some
 *  quiet of its own at both ends, so a real pause is about 0.4 s longer. */
const SHORT_GAP_S = 0.25;

/** How many words at a piece's edge to leave alone, for what lies beyond it.
 *  Two when that was voice nobody could place: it may be the rest of the word,
 *  and then the word before it is pressed too. */
function atEdge(beyond: PieceRecord | undefined, gap: number): number {
  if (!beyond) return 0;
  if (beyond.kind === "unclear" || beyond.input.failed) return 2;
  return gap < SHORT_GAP_S ? 1 : 0;
}

/** Without what was judged on words that may have been cut in two. */
export function trimEdges(piece: PieceTajweed, own: PieceInput, before: PieceRecord | undefined, after: PieceRecord | undefined): PieceTajweed {
  const from = piece.span[0] + atEdge(before, own.t0 - (before?.input.t1 ?? 0));
  const to = piece.span[1] - atEdge(after, (after?.input.t0 ?? 0) - own.t1);
  return { ...piece, weighed: piece.weighed.filter((w) => w.refIndex >= from && w.refIndex < to) };
}

/**
 * The attempt's remarks, in text order. A word said more than once is judged by
 * its best: a remark stands only when every hearing of that word found it. One
 * that could not be judged there did not find it.
 */
export function tajweedReport(pieces: readonly PieceTajweed[]): TajweedReport {
  const places = new Map<string, PieceTajweed["weighed"][number]>();
  const found = new Map<string, number>();
  for (const p of pieces) {
    const nth = new Map<string, number>(); // the same rule twice in one word
    for (const w of p.weighed) {
      const kind = `${w.refIndex}:${w.rule}`;
      const n = nth.get(kind) ?? 0;
      nth.set(kind, n + 1);
      const key = `${kind}:${n}`;
      if (w.broken) found.set(key, (found.get(key) ?? 0) + 1);
      const before = places.get(key);
      if (!before || (before.broken && (!w.broken || w.margin < before.margin))) places.set(key, w);
    }
  }
  const report: TajweedReport = { remarks: [], places: [] };
  for (const [key, w] of places) {
    if (HELD_BACK.has(w.rule)) continue;
    const said = pieces.filter((p) => p.span[0] <= w.refIndex && w.refIndex < p.span[1]).length;
    if (w.broken && found.get(key)! < said) continue; // neither right nor wrong
    report.places.push({ refIndex: w.refIndex, rule: w.rule });
    if (w.broken) report.remarks.push({ refIndex: w.refIndex, rule: w.rule, counts: w.counts, margin: w.margin });
  }
  report.remarks.sort((a, b) => a.refIndex - b.refIndex || a.rule.localeCompare(b.rule));
  // The same rule twice in one word is one remark.
  report.remarks = report.remarks.filter((r, i, all) => !(i && all[i - 1].refIndex === r.refIndex && all[i - 1].rule === r.rule));
  return report;
}

/** Only what lies on words the screen says were recited right. */
export function onWords(report: TajweedReport, said: ReadonlySet<number>): TajweedReport {
  return { remarks: report.remarks.filter((r) => said.has(r.refIndex)), places: report.places.filter((p) => said.has(p.refIndex)) };
}
