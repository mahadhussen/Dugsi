import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CHAPTERS, DUAS, TOPICS, duaAudioUrl, getDua, textOf } from "../lib/dua";
import { MOMENTS, getMoment } from "../lib/dua/moments";

const raw = JSON.parse(readFileSync(new URL("../scripts/dua/hisn-raw.json", import.meta.url), "utf8")) as { id: number; ch: number; ar: string }[];

test("every one of the 267 items and 132 chapters of Hisn al-Muslim is there", () => {
  assert.deepEqual(DUAS.map((d) => d.id), Array.from({ length: 267 }, (_, i) => i + 1));
  assert.deepEqual(CHAPTERS.map((c) => c.n), Array.from({ length: 132 }, (_, i) => i + 1));
  const topics = new Set(TOPICS.map((t) => t.id));
  for (const c of CHAPTERS) {
    assert.ok(topics.has(c.topic), `chapter ${c.n}`);
    assert.ok(DUAS.some((d) => d.ch === c.n), `chapter ${c.n} is empty`);
  }
  for (const t of topics) assert.ok(CHAPTERS.some((c) => c.topic === t), `topic ${t} is empty`);
  for (const r of raw) assert.equal(getDua(r.id)!.ch, r.ch);
});

test("everything to recite has Arabic, transliteration, translation and a name", () => {
  for (const d of DUAS) {
    assert.ok(d.name && d.en, `${d.id}`);
    assert.ok(Number.isInteger(d.rep) && d.rep >= 1, `${d.id}`);
    assert.equal(duaAudioUrl(d.id), `https://www.hisnmuslim.com/audio/ar/${d.id}.mp3`);
    if (d.kind === "guide") continue;
    for (const t of [d, d.evening]) {
      if (!t) continue;
      assert.match(t.ar, /[\u0621-\u064a]/, `${d.id}`);
      assert.match(t.tr, /[a-z]/i, `${d.id}`);
      assert.doesNotMatch(t.ar, /[A-Za-z]/, `${d.id}`);
      // The source's own markup must not leak through.
      assert.doesNotMatch(t.tr, /AA|\/|[<>{}]|\btimes\b/, `${d.id}: ${t.tr}`);
      assert.doesNotMatch(t.en, /AA|[<>{}¦]/, `${d.id}: ${t.en}`);
    }
  }
});

test("brackets close and no vowel sign stands alone", () => {
  for (const d of DUAS) {
    for (const s of [d.ar, d.tr, d.en, d.note ?? "", d.evening?.ar ?? "", d.evening?.tr ?? "", d.evening?.en ?? ""]) {
      for (const [a, b] of ["()", "[]", "“”", "﴿﴾"]) assert.equal(s.split(a).length, s.split(b).length, `${d.id}: ${s}`);
    }
    if (d.quran) continue;
    assert.doesNotMatch(d.ar, /(?<![\u0621-\u065f\u0670])[\u064b-\u0652]|[\u064b-\u0650\u0652]\u0651?[\u064b-\u0650\u0652]/u, `${d.id}`);
  }
});

// Consonants say whether a transliteration is of the same words as the Arabic:
// this found words missing in five of the source's own transliterations.
const AR: Record<string, string> = { ب: "b", ت: "t", ث: "T", ج: "j", ح: "h", خ: "K", د: "d", ذ: "T", ر: "r", ز: "z", س: "s", ش: "S", ص: "s", ض: "d", ط: "t", ظ: "T", غ: "G", ف: "f", ق: "q", ك: "k", ل: "l", م: "m", ن: "n", ه: "h", ة: "h" };
const LABELS = /\b(reply|or|for milk|if you forgot|you say|the one who hears it|you reply|when pleased|when displeased|then|facing the kaʿbah|on the way back add):/g;
const single = (s: string) => s.replace(/(.)\1+/g, "$1");
const bonesAr = (s: string) => single([...s].map((c) => AR[c] ?? "").join(""));
const bonesLatin = (s: string) =>
  single(
    s
      .toLowerCase()
      .replace(LABELS, "")
      .replace(/\(say (the name|your need)\)/g, "")
      .replace(/th/g, "T")
      .replace(/sh/g, "S")
      .replace(/kh/g, "K")
      .replace(/gh/g, "G")
      .replace(/[^a-zTSKG]|[aeiouwy]/g, ""),
  );

/** Consonants in one and not in the other, leaving out l, n, h and t, which
 *  Arabic spelling writes where speech drops them. */
function strays(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) d[i][j] = a[i - 1] === b[j - 1] ? d[i - 1][j - 1] : 1 + Math.min(d[i - 1][j], d[i][j - 1]);
  let n = 0;
  for (let i = a.length, j = b.length; i > 0 || j > 0; ) {
    if (i > 0 && j > 0 && a[i - 1] === b[j - 1]) i--, j--;
    else if (i > 0 && (j === 0 || d[i - 1][j] <= d[i][j - 1])) n += /[lnht]/.test(a[--i]) ? 0 : 1;
    else n += /[lnht]/.test(b[--j]) ? 0 : 1;
  }
  return n;
}

test("each transliteration says the same words as its Arabic", () => {
  // Known and right: "so-and-so" in the Arabic is a gap to fill in the Latin
  // (74, 129, 130, 155, 158), and the takbir the Arabic of 236 only mentions.
  const known: Record<number, number> = { 74: 3, 129: 3, 130: 1, 155: 4, 158: 4, 236: 9 };
  for (const d of DUAS) {
    if (d.kind === "guide") continue;
    for (const t of [d, d.evening]) {
      if (!t) continue;
      const n = strays(bonesAr(t.ar), bonesLatin(t.tr));
      assert.ok(n <= (known[d.id] ?? 1), `${d.id}: ${n} stray consonants\n${t.ar}\n${t.tr}`);
    }
  }
});

test("Quran passages are Dugsi's own locked text, word for word", () => {
  for (const d of DUAS) {
    if (!d.quran || d.kind === "guide") continue;
    const bare = (s: string) => s.replace(/[۝\s]/g, "");
    for (const [s, from, to] of d.quran) {
      const verses = JSON.parse(readFileSync(new URL(`../lib/quran/data/${s}.json`, import.meta.url), "utf8")).verses as { n: number; text: string }[];
      const want = verses.filter((v) => v.n >= from && v.n <= to).map((v) => v.text);
      // 235 is the supplication inside 2:201, without the words that lead to it.
      if (d.id === 235) assert.ok(want[0].endsWith(d.ar));
      else assert.ok(bare(d.ar).includes(bare(want.join(""))), `${d.id}`);
    }
  }
});

test("the counts of Hisn al-Muslim", () => {
  const facit: Record<number, number> = { 33: 3, 41: 3, 72: 10, 80: 4, 82: 3, 83: 7, 86: 3, 87: 3, 91: 100, 92: 10, 93: 100, 94: 3, 96: 100, 97: 3, 98: 10, 99: 3, 119: 3, 148: 7 };
  for (const [id, rep] of Object.entries(facit)) assert.equal(getDua(Number(id))!.rep, rep, id);
});

test("the evening has its own words where the book gives them", () => {
  assert.deepEqual(DUAS.filter((d) => d.evening).map((d) => d.id), [77, 78, 80, 81, 89, 90]);
  for (const d of DUAS) {
    if (!d.evening) continue;
    assert.doesNotMatch(d.evening.ar, /أَصْبَحْنَا وَأَصْبَحَ|أَصْبَحْتُ|هَذَا الْيَوْمِ/, `${d.id}`);
    assert.match(d.evening.ar, /أَمْس/, `${d.id}`);
    assert.match(d.evening.tr, /ams/i, `${d.id}`);
    assert.equal(textOf(d, true), d.evening);
    assert.equal(textOf(d, false), d);
  }
  assert.match(getDua(77)!.tr, /hathal-yawm/);
  assert.match(getDua(77)!.evening!.tr, /hathihil-laylah/);
});

test("each moment holds what the book says belongs to it", () => {
  const ids = (m: Parameters<typeof getMoment>[0]) => new Set(getMoment(m).ids);
  for (const only of [93, 94, 95]) assert.ok(ids("morning").has(only) && !ids("evening").has(only));
  assert.ok(ids("evening").has(97) && !ids("morning").has(97));
  assert.ok(ids("after-fajr").has(73) && ids("after-fajr").has(72));
  assert.ok(ids("after-maghrib").has(72) && !ids("after-maghrib").has(73));
  for (const m of ["after-dhuhr", "after-asr", "after-isha"] as const) assert.deepEqual([...ids(m)], [66, 67, 68, 69, 70, 71]);
  assert.equal(getMoment("after-fajr").reps![70], 3);
  assert.equal(getMoment("after-maghrib").reps![70], 3);
  assert.equal(getMoment("after-dhuhr").reps, undefined);
  for (const m of MOMENTS) for (const id of m.ids) assert.ok(getDua(id));
});
