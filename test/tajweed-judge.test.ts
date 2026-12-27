import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import type { LogProbs } from "@/lib/follow/ctc";
import { judgeSound } from "@/lib/tajweed/judge";
import { expectedSound, signIds, SIGNS, soundWords, type PhoneticForms, type SoundWord } from "@/lib/tajweed/sound-text";
import { mel } from "../public/tajweed-mel.js";

const DIR = new URL("./fixtures/tajweed/", import.meta.url);
const json = (path: string | URL) => JSON.parse(readFileSync(path, "utf8"));

/** The stored words of a verse, from word `from` on. */
function verse(surah: number, ayah: number, from = 0): SoundWord[] {
  const forms = json(new URL(`../public/sounds/${surah}.json`, import.meta.url))[ayah - 1] as PhoneticForms[];
  const file = new URL(`../lib/quran/data/${surah}.json`, import.meta.url);
  const text: string[] = surah === 1 ? forms.map(() => "") : json(file).verses[ayah - 1].text.split(/\s+/).filter(Boolean);
  return soundWords(text, forms)!.slice(from);
}

interface Facit {
  ramar: number;
  vokab: number;
  hort: string;
  vantat: string;
  stopp: number[];
  harakah_s: number | null;
  enheter: { ord: number; regel: string; start: number; slut: number; sek: number | null; harakat: number | null; kvot: number | null; larm: boolean | null }[];
}
function load(name: string): { facit: Facit; lp: LogProbs } {
  const facit = json(new URL(`${name}.json`, DIR)) as Facit;
  const raw = readFileSync(new URL(`${name}.f32`, DIR));
  const data = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  return { facit, lp: { frames: facit.ramar, vocab: facit.vokab, data } };
}
const NAMES = readdirSync(DIR).filter((f) => f.endsWith(".f32")).map((f) => f.slice(0, -4));
const wordsOf = (name: string) => {
  const m = name.match(/^qurashi-(\d+)-(\d+)$/);
  return m ? verse(+m[1], +m[2]) : verse(5, 109, 7);
};
const RULE: Record<string, string> = { madd_naturlig: "madd_natural", madd_munfasil: "madd_munfasil", madd_muttasil: "madd_muttasil", madd_lazim: "madd_lazim", shadda: "shaddah" };

test("the judge gives the same numbers as the one that was measured", () => {
  assert.equal(NAMES.length, 7);
  for (const name of NAMES) {
    const { facit, lp } = load(name);
    // Used only where the piece has fewer than two natural madds of its own.
    const r = judgeSound(lp, wordsOf(name), { munfasil: 4, count: facit.harakah_s })!;
    assert.ok(r, name);
    assert.equal(r.expected.text, facit.vantat, name);
    assert.equal(r.heard, facit.hort, name);
    assert.deepEqual(r.stops.map((k) => k + 1), facit.stopp, name);
    if (facit.harakah_s === null) assert.equal(r.count, null, name);
    else assert.ok(Math.abs(r.count! - facit.harakah_s) < 0.001, `${name}: count ${r.count}`);
    for (const e of facit.enheter) {
      if (e.kvot === null) continue;
      // Of a munfasil read on two counts the first judge held only the second
      // half; the verdict must be the same, the numbers cannot be.
      const half = e.regel === "madd_munfasil" && e.slut - e.start === 1;
      const j = r.judged.find((x) => x.end === e.slut && x.start === e.start - (half ? 1 : 0));
      if (half) {
        assert.equal(j?.broken, e.larm, name);
        continue;
      }
      // The last sound has no length, and rules that need one are not judged there.
      if (!j) {
        assert.equal(e.larm, null, `${name}: ${e.regel} in word ${e.ord}`);
        continue;
      }
      assert.equal(j.rule, RULE[e.regel] ?? e.regel, name);
      assert.equal(j.word + 1, e.ord, name);
      assert.ok(Math.abs(j.margin - e.kvot) < 0.01, `${name}: ${e.regel} ${j.margin} not ${e.kvot}`);
      if (e.harakat !== null) assert.ok(Math.abs(j.counts! - e.harakat) < 0.01, `${name}: ${e.regel} ${j.counts} not ${e.harakat}`);
      if (e.larm !== null) assert.equal(j.broken, e.larm, `${name}: ${e.regel} in word ${e.ord}`);
    }
  }
});

test("one natural madd is no tempo: rules that need a length stay silent", () => {
  const { lp } = load("qurashi-112-1");
  const r = judgeSound(lp, wordsOf("qurashi-112-1"), { munfasil: 4 })!;
  assert.equal(r.count, null);
  assert.ok(r.judged.every((j) => j.rule === "qalqalah"));
});

test("two verses in one breath: nothing is said of the words that meet", () => {
  // 100:6-7: said on without a stop, the daal of kanood has no bounce.
  const words = [...verse(100, 6), ...verse(100, 7)];
  const text = expectedSound(words, [3], { munfasil: 4, stop: 2 });
  const bounce = text.units.find((u) => u.kind === "qalqalah" && u.word === 3)!;
  const said = signIds(text.text.slice(0, bounce.start) + text.text.slice(bounce.end)).flatMap((id, i, all) => (all[i - 1] === id ? [0, id, id, id, id] : [id, id, id, id, id]));
  const vocab = SIGNS.length + 1;
  const data = new Float32Array(said.length * vocab).fill(-12);
  said.forEach((id, t) => (data[t * vocab + id] = 0));
  const r = judgeSound({ frames: said.length, vocab, data }, words, { munfasil: 4 })!;
  assert.ok(r.judged.length > 3, "the rest is judged");
  assert.deepEqual(r.judged.filter((j) => j.word === 3 || j.word === 4), []);
  assert.deepEqual(r.findings, []);
});

test("another verse's words are not judged on this sound", () => {
  const { lp } = load("qurashi-112-1");
  assert.equal(judgeSound(lp, verse(114, 4), { munfasil: 4 }), null);
});

test("a munfasil read on two counts is only a slip for who chose four", () => {
  const { lp } = load("qdat-separate_madd-2");
  const rules = (munfasil: 2 | 4) => judgeSound(lp, wordsOf("qdat-separate_madd-2"), { munfasil })!.findings.map((f) => f.rule);
  assert.ok(rules(4).includes("madd_munfasil"));
  assert.ok(!rules(2).includes("madd_munfasil"));
});

test("the sound picture is the one the model was trained on", () => {
  const facit = json(new URL("mel.json", DIR)) as { form: [number, number]; rutor: [number, number, number][] };
  const x = Float32Array.from({ length: 24000 }, (_, n) => {
    const t = n / 16000;
    return 0.3 * Math.sin(2 * Math.PI * (200 + 1500 * t) * t) + 0.05 * Math.sin(2 * Math.PI * 3100 * t);
  });
  const m = mel(x) as { frames: number; data: Float32Array };
  assert.deepEqual([m.data.length / m.frames, m.frames], facit.form);
  for (const [b, t, v] of facit.rutor) assert.ok(Math.abs(m.data[b * m.frames + t] - v) < 1e-4, `band ${b}, frame ${t}: ${m.data[b * m.frames + t]} not ${v}`);
});
