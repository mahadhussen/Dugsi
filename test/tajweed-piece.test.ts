// How the ear's answers on the pieces become the attempt's remarks.
import { test } from "node:test";
import assert from "node:assert/strict";
import type { PieceInput } from "../lib/follow/follower";
import { onWords, tajweedReport, trimEdges, type PieceTajweed } from "../lib/tajweed/piece";
import type { SoundRule } from "../lib/tajweed/limits";

const place = (refIndex: number, rule: SoundRule, broken: boolean, margin = broken ? 20 : -20) => ({ word: 0, refIndex, rule, broken, margin, counts: 1, seconds: 0.2, start: 0, end: 1 });
const piece = (span: [number, number], ...weighed: ReturnType<typeof place>[]): PieceTajweed => ({ span, weighed, count: 0.2 });
const at = (t0: number, t1: number): PieceInput => ({ id: 0, t0, t1, text: "", source: "model" });

test("a word at a cut that may lie inside it is not judged", () => {
  const p = piece([3, 6], place(3, "shaddah", true), place(4, "ikhfa", true), place(5, "qalqalah", true));
  const left = (before?: PieceInput, after?: PieceInput) => trimEdges(p, at(10, 14), before, after).weighed.map((w) => w.refIndex);
  assert.deepEqual(left(), [3, 4, 5], "nothing near");
  assert.deepEqual(left(at(5, 9), at(15, 18)), [3, 4, 5], "real pauses");
  assert.deepEqual(left(at(5, 9.95), at(15, 18)), [4, 5]);
  assert.deepEqual(left(at(5, 9), at(13.99, 18)), [3, 4]);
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
