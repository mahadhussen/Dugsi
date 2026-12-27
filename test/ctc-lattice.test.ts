// The vowel judge runs on the page's main thread, so it asks its hundred
// "and with this letter instead?" questions of one kept table. The answers
// must be the same numbers as working each out from scratch.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ctcLattice, ctcNll, type LogProbs } from "../lib/follow/ctc";

const DIR = new URL("./fixtures/ctc/", import.meta.url);
const facit = JSON.parse(readFileSync(new URL("facit.json", DIR), "utf8"));
const same = (a: number, b: number, what: string) =>
  assert.ok(a === b || Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(b)), `${what}: ${a} vs ${b}`);

test("one letter changed: the kept table gives ctcNll's number, on real model output", () => {
  const vocab = Object.keys(facit.vocab).length;
  for (const c of facit.clips) {
    const b = readFileSync(new URL(`${c.name}.lp.f32`, DIR));
    const lp: LogProbs = { frames: c.frames, vocab, data: new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)) };
    const fit = ctcLattice(lp, c.ids, facit.blank);
    same(fit.nll, ctcNll(lp, c.ids, facit.blank), c.name);
    c.ids.forEach((_: number, k: number) => {
      // Every vowel mark, and the letter's neighbours (a doubled letter needs
      // a blank between, a case of its own).
      for (const id of [46, 47, 48, c.ids[k - 1], c.ids[k + 1]].filter((x) => x !== undefined)) {
        const alt = c.ids.slice();
        alt[k] = id;
        same(fit.substituted(k, id), ctcNll(lp, alt, facit.blank), `${c.name} letter ${k} → ${id}`);
      }
    });
  }
});

test("the kept table on short texts and texts that cannot fit", () => {
  let x = 7;
  const rnd = () => (x = (x * 48271) % 2147483647) / 2147483647;
  for (let n = 1; n <= 6; n++)
    for (const frames of [1, 2, 3, 5, 9]) {
      const vocab = 4;
      const data = new Float32Array(frames * vocab);
      for (let t = 0; t < frames; t++) {
        const p = Array.from({ length: vocab }, rnd);
        const sum = p.reduce((a, b) => a + b, 0);
        p.forEach((v, i) => (data[t * vocab + i] = Math.log(v / sum)));
      }
      const lp = { frames, vocab, data };
      const ids = Array.from({ length: n }, () => 1 + Math.floor(rnd() * 3));
      const fit = ctcLattice(lp, ids, 0);
      same(fit.nll, ctcNll(lp, ids, 0), `${ids}`);
      ids.forEach((_, k) => {
        for (const id of [1, 2, 3]) {
          const alt = ids.slice();
          alt[k] = id;
          same(fit.substituted(k, id), ctcNll(lp, alt, 0), `${ids} letter ${k} → ${id}, ${frames} frames`);
        }
      });
    }
});

test("judging a long piece costs a few readings of the text, not one per question", async () => {
  const { judgeVowels, encodeWords } = await import("../lib/follow/vowel-judge");
  const { loadCtcText } = await import("../lib/quran/ctc-text");
  const vocab = { ids: facit.vocab, blank: facit.blank, delimiter: facit.delimiter };
  const words = (await loadCtcText(1))[6]; // verse 7, the longest piece of Al-Fatiha
  const { ids } = encodeWords(words, vocab);
  const V = Object.keys(facit.vocab).length;
  const frames = 740; // the longest piece the segmenter makes, 15 s
  const data = new Float32Array(frames * V).fill(-9);
  for (let t = 0; t < frames; t++) {
    const k = Math.floor((t / frames) * ids.length);
    const mid = t - Math.floor((k * frames) / ids.length) >= 2;
    data[t * V + (mid ? ids[k] : facit.blank)] = -0.01;
  }
  const lp: LogProbs = { frames, vocab: V, data };
  // The best of a few runs, so a busy machine does not decide.
  const best = (f: () => unknown) =>
    Math.min(
      ...Array.from({ length: 7 }, () => {
        const t = performance.now();
        f();
        return performance.now() - t;
      }),
    );
  const reading = best(() => ctcNll(lp, ids, facit.blank));
  const judging = best(() => judgeVowels(lp, words, vocab));
  assert.ok(judging < 20 * reading, `${judging.toFixed(1)} ms against ${reading.toFixed(1)} ms for one reading`);
  assert.deepEqual(judgeVowels(lp, words, vocab), []);
});
