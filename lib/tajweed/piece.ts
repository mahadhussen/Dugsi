// The tajweed judge on a whole attempt: which text words a piece of recitation
// was placed on, how those words should sound, and the pieces' answers put
// together. Pure; lib/listen/tajweed-pass.ts runs the model.

import type { LogProbs } from "@/lib/follow/ctc";
import type { PieceRecord } from "@/lib/follow/follower";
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
  /** Places judged, per rule. */
  judged: Partial<Record<SoundRule, number>>;
}

/** One piece's answers, on text words. */
export interface PieceTajweed {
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
  if (piece.input.cutStart) unsure.add(0);
  if (piece.input.cutEnd) unsure.add(words.length - 1);
  return { words: words as SoundWord[], from, unsure };
}

/** Judge one piece. `count`: the reciter's tempo from the pieces before. */
export function judgePiece(lp: LogProbs, sound: PieceSound, munfasil: 2 | 4, count: number | null): PieceTajweed | null {
  const heard = judgeSound(lp, sound.words, { munfasil, count, unsure: sound.unsure });
  if (!heard) return null;
  return { weighed: heard.judged.map((j) => ({ ...j, refIndex: sound.from + j.word })), count: heard.count };
}

/**
 * The attempt's remarks, in text order. A word said more than once is judged by
 * its best: a remark stands only when every hearing of that place found it.
 */
export function tajweedReport(pieces: readonly PieceTajweed[]): TajweedReport {
  const places = new Map<string, PieceTajweed["weighed"][number]>();
  for (const p of pieces) {
    const nth = new Map<string, number>(); // the same rule twice in one word
    for (const w of p.weighed) {
      const kind = `${w.refIndex}:${w.rule}`;
      const n = nth.get(kind) ?? 0;
      nth.set(kind, n + 1);
      const before = places.get(`${kind}:${n}`);
      if (!before || (before.broken && (!w.broken || w.margin < before.margin))) places.set(`${kind}:${n}`, w);
    }
  }
  const judged: TajweedReport["judged"] = {};
  const remarks: TajweedRemark[] = [];
  for (const w of places.values()) {
    if (HELD_BACK.has(w.rule)) continue;
    judged[w.rule] = (judged[w.rule] ?? 0) + 1;
    if (w.broken) remarks.push({ refIndex: w.refIndex, rule: w.rule, counts: w.counts, margin: w.margin });
  }
  remarks.sort((a, b) => a.refIndex - b.refIndex);
  // The same rule twice in one word is one remark.
  return { remarks: remarks.filter((r, i) => !(i && remarks[i - 1].refIndex === r.refIndex && remarks[i - 1].rule === r.rule)), judged };
}
