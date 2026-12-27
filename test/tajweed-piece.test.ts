// How the ear's answers on the pieces become the attempt's remarks.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { PieceInput, PieceRecord } from "../lib/follow/follower";
import { onWords, pieceSound, tajweedReport, trimEdges, type PieceTajweed } from "../lib/tajweed/piece";
import type { SoundRule } from "../lib/tajweed/limits";

const place = (refIndex: number, rule: SoundRule, broken: boolean, margin = broken ? 20 : -20) => ({ word: 0, refIndex, rule, broken, margin, counts: 1, seconds: 0.2, start: 0, end: 1 });
const piece = (span: [number, number], ...weighed: ReturnType<typeof place>[]): PieceTajweed => ({ span, weighed, count: 0.2 });
const at = (t0: number, t1: number): PieceInput => ({ id: 0, t0, t1, text: "", source: "model" });
const said = (t0: number, t1: number, kind: PieceRecord["kind"] = "aligned"): PieceRecord => ({ input: at(t0, t1), tokens: [], tokenWord: [], formula: [], kind, align: null, jumped: false, from: 0 });

test("a word at a cut that may lie inside it is not judged", () => {
  const p = piece([3, 6], place(3, "shaddah", true), place(4, "ikhfa", true), place(5, "qalqalah", true));
  const left = (before?: PieceRecord, after?: PieceRecord) => trimEdges(p, at(10, 14), before, after).weighed.map((w) => w.refIndex);
  assert.deepEqual(left(), [3, 4, 5], "nothing near");
  assert.deepEqual(left(said(5, 9), said(15, 18)), [3, 4, 5], "real pauses");
  assert.deepEqual(left(said(5, 9.95), said(15, 18)), [4, 5]);
  assert.deepEqual(left(said(5, 9), said(13.99, 18)), [3, 4]);
});

test("voice nobody could place may be the rest of the word before it", () => {
  // Qurashi, 2:13: as-sufahaa was cut at the faa and its long madd, 0.37 s
  // later, was a piece of its own that fitted nowhere.
  const p = piece([3, 7], place(3, "shaddah", true), place(4, "ikhfa", true), place(5, "ikhfa", true), place(6, "madd_muttasil", true));
  const left = (before?: PieceRecord, after?: PieceRecord) => trimEdges(p, at(10, 14), before, after).weighed.map((w) => w.refIndex);
  assert.deepEqual(left(undefined, said(14.37, 16, "unclear")), [3, 4]);
  assert.deepEqual(left(said(8, 9.6, "unclear")), [5, 6]);
  assert.deepEqual(left(undefined, said(14.37, 16)), [3, 4, 5, 6], "placed: it was another word");
});

test("a word the length cap cut, and the word next to it, are not judged", () => {
  const word = { m: "", s: "", b: "", e: "" } as never;
  const align = { pairs: [0, 1, 2, 3, 4].map((k) => ({ ref: k, refEnd: k + 1, sim: 1 })), extras: [] } as never;
  const unsure = (cut: Partial<PieceInput>) => [...pieceSound({ ...said(0, 5), input: { ...at(0, 5), ...cut }, align, tokens: ["", "", "", "", ""] }, [word, word, word, word, word])!.unsure].sort();
  assert.deepEqual(unsure({}), []);
  assert.deepEqual(unsure({ cutStart: true }), [0, 1]);
  assert.deepEqual(unsure({ cutEnd: true }), [3, 4]);
});

test("a remark stands only when every hearing of the word found it", () => {
  const wrong = piece([0, 3], place(2, "madd_lazim", true));
  assert.equal(tajweedReport([wrong]).remarks.length, 1);
  assert.equal(tajweedReport([wrong, piece([1, 3], place(2, "madd_lazim", true, 9))]).remarks[0].margin, 9);
  assert.deepEqual(tajweedReport([wrong, piece([1, 3], place(2, "madd_lazim", false))]).remarks, [], "right the second time");
  const unsure = tajweedReport([wrong, piece([1, 3])]);
  assert.deepEqual([unsure.remarks, unsure.places], [[], []], "said again but not judged there: neither right nor wrong");
  assert.equal(tajweedReport([wrong, piece([3, 6])]).remarks.length, 1, "another word said later changes nothing");
});

test("what is held back is neither shown nor counted", () => {
  const r = tajweedReport([piece([0, 4], place(0, "ghunnah", true), place(1, "iqlab", true), place(2, "ikhfa_shafawi", true), place(3, "idgham_ghunnah", false))]);
  assert.deepEqual(r, { remarks: [], places: [] });
});

test("words called wrong are left out of the remarks and of the count", () => {
  const r = tajweedReport([piece([0, 2], place(0, "qalqalah", true), place(1, "qalqalah", false))]);
  assert.deepEqual([r.places.length, r.remarks.length], [2, 1]);
  const shown = onWords(r, new Set([1]));
  assert.deepEqual([shown.places.length, shown.remarks.length], [1, 0]);
});
