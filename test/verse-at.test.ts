import assert from "node:assert/strict";
import { test } from "node:test";
import { verseAt, type Row } from "../lib/quran/verse-at";

const screen = { top: 64, height: 844 };
/** Pages of lines 40 px high; each line is [first verse, verses it opens]. */
const page = (name: string, top: number, lines: [number, number[]][]): Row[] =>
  lines.map(([verse, begins], i) => ({ page: name, verse, begins, top: top + i * 40, bottom: top + i * 40 + 40 }));

test("the first verse that begins in the upper part of the screen", () => {
  assert.equal(verseAt(page("1", 40, [[1, []], [1, [2]], [2, [3]]]), screen), 2);
});

test("the verse the reader was at stays while it begins there", () => {
  assert.equal(verseAt(page("1", 80, [[1, [1]], [1, [2]], [2, [3]]]), screen, { verse: 3, page: "1" }), 3);
});

test("scrolling up: the page left behind, below the screen, does not count", () => {
  const rows = [...page("1", 80, [[62, [62]], [62, [63]]]), ...page("2", 1200, [[112, [112]], [112, []]])];
  assert.equal(verseAt(rows, screen, { verse: 112, page: "2" }), 62);
});

test("scrolling up: nor while only its first lines show at the bottom", () => {
  const rows = [...page("1", 80, [[62, [62]], [62, [63]]]), ...page("2", 700, [[112, [112]], [112, []]])];
  assert.equal(verseAt(rows, screen, { verse: 112, page: "2" }), 62);
});

test("a line counts while more of it shows than is hidden", () => {
  assert.equal(verseAt(page("1", 52, [[1, [1]], [1, [2]]]), screen, { verse: 1, page: "1" }), 1);
  assert.equal(verseAt(page("1", 44, [[1, [1]], [1, [2]]]), screen, { verse: 1, page: "1" }), 2);
});

test("two pages side by side: the one being read counts while it is there", () => {
  const rows = [...page("1", 80, [[10, [10]], [10, [11]]]), ...page("2", 80, [[20, []], [20, [21]]])];
  assert.equal(verseAt(rows, screen, { verse: 20, page: "2" }), 21);
  assert.equal(verseAt(rows, screen, { verse: 90, page: "9" }), 10);
});

test("in the middle of a long verse it is that verse", () => {
  const long = page("1", -400, Array.from({ length: 40 }, () => [282, []] as [number, number[]]));
  assert.equal(verseAt(long, screen, { verse: 282, page: "1" }), 282);
});

test("a line sliding under the bar does not step back to the verse it ends", () => {
  const rows = page("1", 50, [[5, [6]], [6, []], ...Array.from({ length: 20 }, () => [6, []] as [number, number[]])]);
  assert.equal(verseAt(rows, screen, { verse: 6, page: "1" }), 6);
});

test("nothing but the results on the screen: no answer", () => {
  assert.equal(verseAt(page("1", 900, [[1, [1]]]), screen, { verse: 5, page: "1" }), null);
});
