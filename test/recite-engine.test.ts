// The reciting engine end to end in Node: a fake microphone, the real
// segmenter, the real clients (asr.ts, vowels.ts), the real follower and
// verdict; only the two model workers are scripted. What it guards: a piece
// the vowel model never judged is not shown as said with the right vowels.
import { afterEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import { loadSurah } from "../lib/quran";
import { loadCtcText } from "../lib/quran/ctc-text";
import { buildRef } from "../lib/follow/text";
import { bestMarks } from "../lib/follow/follower";
import { encodeWords } from "../lib/follow/vowel-judge";
import { ReciteEngine, type EngineResult, type EngineSnapshot } from "../lib/listen/recite-engine";
import { VOWEL_VOCAB } from "../lib/listen/vowel-pass";
import { asr } from "../lib/listen/asr";
import { vowels } from "../lib/listen/vowels";
import { tajweedEar } from "../lib/listen/tajweed-model";
import { readSoundWords } from "./support/sounds";
import { expectedSound, signIds, SIGNS, type SoundWord } from "../lib/tajweed/sound-text";
import { feedMic, installBrowser, SAMPLE_RATE as SR } from "./support/fake-browser";

type Msg = { type: string; id: number; audio: Float32Array };
type VowelReply = string[] | "failed" | "crash" | "silent";

/** What the two models answer, piece by piece. */
let heardText: string[] = [];
let vowelReplies: VowelReply[] = [];
let vowelDevice = "webgpu";
/** What the tajweed ear hears, in its own signs. */
let soundReplies: (string | "failed" | "silent")[] = [];
let log: string[] = [];
let holdAsr = false;
let heldAsr: (() => void)[] = [];

/** Per-frame scores of a model that clearly heard these words. */
function logitsOf(words: string[]) {
  const { ids } = encodeWords(words, VOWEL_VOCAB);
  const vocab = Math.max(...Object.values(VOWEL_VOCAB.ids)) + 1;
  const seq = [VOWEL_VOCAB.blank, ...ids.flatMap((id) => [id, id, VOWEL_VOCAB.blank])];
  const data = new Float32Array(seq.length * vocab);
  seq.forEach((id, t) => (data[t * vocab + id] = 12));
  return { frames: seq.length, vocab, data };
}

/** The same for the tajweed model: every sign lasts five frames, one count. */
function soundLogits(text: string) {
  const vocab = SIGNS.length + 1;
  const ids = signIds(text).flatMap((id, i, all) => (all[i - 1] === id ? [0, id, id, id, id] : [id, id, id, id, id]));
  const data = new Float32Array(ids.length * vocab);
  ids.forEach((id, t) => (data[t * vocab + id] = 12));
  return { frames: ids.length, vocab, data };
}

/** How much sound each model was given, in samples. */
const heardLengths: Record<"asr" | "vowel" | "tajweed", number[]> = { asr: [], vowel: [], tajweed: [] };

class FakeWorker {
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onerror: (() => void) | null = null;
  private readonly kind: "asr" | "vowel" | "tajweed";
  constructor(url: string) {
    this.kind = url.includes("vowel") ? "vowel" : url.includes("tajweed") ? "tajweed" : "asr";
  }
  terminate() {
    this.onmessage = null;
  }
  private say(data: unknown) {
    queueMicrotask(() => this.onmessage?.({ data }));
  }
  postMessage(m: Msg) {
    if (m.type !== "load") heardLengths[this.kind].push(m.audio.length);
    if (m.type === "load") return this.say({ type: "ready", device: this.kind === "vowel" ? vowelDevice : "wasm" });
    if (this.kind === "asr") {
      log.push("listen");
      const text = heardText.shift() ?? "";
      const ws = text.split(" ").filter(Boolean);
      const step = m.audio.length / SR / Math.max(1, ws.length);
      const words = ws.map((w, i) => ({ text: w, start: i * step, end: (i + 1) * step - 0.05 }));
      // As slow as speech itself: no provisional decodes of an open piece.
      const answer = () => this.say({ type: "result", id: m.id, text, words, ms: (m.audio.length / SR) * 1000 });
      if (holdAsr) heldAsr.push(answer);
      else answer();
      return;
    }
    if (this.kind === "tajweed") {
      log.push("tajweed");
      const reply = soundReplies.shift() ?? "silent";
      if (reply === "silent") return;
      if (reply === "failed") return this.say({ type: "logits-failed", id: m.id, message: "out of memory" });
      return this.say({ type: "result", id: m.id, ...soundLogits(reply), ms: 100 });
    }
    log.push("vowels");
    const r = vowelReplies.shift() ?? "silent";
    if (r === "silent") return;
    if (r === "crash") return queueMicrotask(() => this.onerror?.());
    if (r === "failed") return this.say({ type: "logits-failed", id: m.id, message: "out of memory" });
    this.say({ type: "result", id: m.id, ...logitsOf(r), ms: 100 });
  }
}

installBrowser(FakeWorker);

/** Seconds of a voice (a loud hum), or of a quiet room. */
function sound(seconds: number, loud: boolean): Float32Array {
  let x = 1;
  return Float32Array.from({ length: Math.round(seconds * SR) }, (_, i) => {
    x = (x * 48271) % 2147483647; // fixed noise: the same every run
    return (x / 2147483647 - 0.5) * 0.002 + (loud ? 0.3 * Math.sin(i * 0.08) : 0);
  });
}
const settle = async () => {
  for (let i = 0; i < 50; i++) await Promise.resolve();
};

async function reciter(script: { heard: string[]; vowels: VowelReply[]; tajweed?: typeof soundReplies }) {
  heardText = [...script.heard];
  vowelReplies = [...script.vowels];
  soundReplies = [...(script.tajweed ?? [])];
  log = [];
  const ayat = (await loadSurah(1)).ayat;
  const ctc = await loadCtcText(1);
  const snaps: EngineSnapshot[] = [];
  const engine = new ReciteEngine({
    ref: buildRef(ayat),
    useModel: true,
    vowelWords: ayat.flatMap((a) => ctc[a.number - 1]),
    tajweed: script.tajweed && { sounds: readSoundWords(1, ayat), munfasil: 2 },
    autoStopMs: null,
    onUpdate: (s) => snaps.push(s),
  });
  assert.equal(await engine.start(), true);
  await settle();
  feedMic(sound(1, false));
  return {
    engine,
    snaps,
    /** Say one piece: a voice, then a pause that closes it. */
    async say(seconds = 3) {
      feedMic(sound(seconds, true));
      feedMic(sound(1.5, false));
      await settle();
    },
    async stop(waitMs = 0): Promise<EngineResult> {
      const done = engine.stop();
      await settle();
      if (waitMs) mock.timers.tick(waitMs);
      await settle();
      return (await done)!;
    },
  };
}
/** Words by how their vowels were checked: against the sound, only against
 *  what the listening model wrote, or not at all. */
const checked = (r: EngineResult) => [r.verdict.vowels.sound, r.verdict.vowels.written, r.verdict.vowels.none];
const vowelMistakes = (r: EngineResult) => r.verdict.mistakes.filter((m) => m.vowel).map((m) => `${m.refIndex}:${m.vowel!.want}→${m.vowel!.heard}`);

// The listening model wrote al-ḥamda for al-ḥamdu (word 4 of the surah).
const HAMDA = "الْحَمْدَ لِلَّهِ رَبِّ الْعَالَمِينَ";
const HAMDU = "الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ";
const RAHMAN = "الرَّحْمَنِ الرَّحِيمِ";

mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
afterEach(() => {
  asr.unload();
  vowels.unload();
  tajweedEar.unload();
  for (const k of ["asr", "vowel", "tajweed"] as const) heardLengths[k] = [];
  holdAsr = false;
  heldAsr = [];
  vowelDevice = "webgpu";
});

test("the vowel model's judgement stands over the vowels the listening model wrote", async () => {
  const r = await reciter({ heard: [HAMDA], vowels: [HAMDU.split(" ")] });
  await r.say();
  assert.deepEqual(vowelMistakes(await r.stop()), []);
});

test("a wrong vowel the vowel model hears is shown, though the listening model wrote the text's", async () => {
  const r = await reciter({ heard: [HAMDU], vowels: [HAMDA.split(" ")] });
  await r.say();
  assert.deepEqual(vowelMistakes(await r.stop()), ["4:u→a"]);
});

test("the 60 s cap at stop: a piece never judged falls back to the vowels the listening model wrote", async () => {
  const r = await reciter({ heard: [HAMDA], vowels: ["silent"] });
  await r.say();
  let done = false;
  const stopping = r.engine.stop().then((x) => ((done = true), x!));
  await settle();
  mock.timers.tick(59_000);
  await settle();
  assert.equal(done, false, "it waits for the vowel model");
  mock.timers.tick(1_000);
  await settle();
  assert.equal(done, true, "but no longer than 60 s");
  assert.deepEqual(vowelMistakes(await stopping), ["4:u→a"]);
});

test("a run that failed: the piece falls back to the vowels the listening model wrote", async () => {
  const r = await reciter({ heard: [HAMDA], vowels: ["failed"] });
  await r.say();
  assert.deepEqual(vowelMistakes(await r.stop()), ["4:u→a"]);
});

test("the vowel worker crashes: its piece falls back, and the stop does not hang", async () => {
  const r = await reciter({ heard: [HAMDA], vowels: ["crash"] });
  await r.say();
  assert.equal(vowels.status, "failed");
  assert.deepEqual(vowelMistakes(await r.stop()), ["4:u→a"]);
});

test("judged and unjudged pieces in one attempt: each by what heard it", async () => {
  // Piece 1 is judged (right); piece 2 is not, and the listening model wrote
  // ar-raḥmanu for ar-raḥmāni.
  const r = await reciter({ heard: [HAMDA, "الرَّحْمَنُ الرَّحِيمِ"], vowels: [HAMDU.split(" "), "silent"] });
  await r.say();
  await r.say(2);
  const result = await r.stop(60_000);
  assert.deepEqual(vowelMistakes(result), ["8:i→u"]);
  assert.deepEqual(checked(result), [4, 2, 0]);
  assert.equal(result.vowelDevice, "webgpu");
});

test("while a piece waits for the vowel model, nothing is said about its vowels", async () => {
  const r = await reciter({ heard: [HAMDA], vowels: ["silent"] });
  await r.say();
  const live = r.snaps.at(-1)!.follow;
  assert.equal(live.vowels!.pending.size, 1);
  const m = bestMarks(live).get(4)!;
  assert.deepEqual([m.status, m.vowels], ["correct", "none"], "no accusation that the answer may take back");
  r.engine.cancel();
});

test("nothing judged: the result does not say the vowel model ran", async () => {
  vowelDevice = "wasm"; // a computer without WebGPU: too slow for the wait
  const r = await reciter({ heard: [HAMDU], vowels: ["silent"] });
  await r.say();
  const result = await r.stop(60_000);
  assert.deepEqual(checked(result), [0, 4, 0]);
  assert.equal(result.vowelDevice, null);
  assert.equal(r.snaps.at(-1)!.vowelModel!.device, "wasm", "the screen can say where it runs");
});

test("no vowel marks written and no vowel model: the vowels are not checked", async () => {
  const r = await reciter({ heard: ["الحمد لله رب العالمين"], vowels: ["failed"] });
  await r.say();
  assert.deepEqual(checked(await r.stop()), [0, 0, 4]);
});

test("a word the vowel model heard as something else is not counted as checked", async () => {
  const r = await reciter({ heard: [HAMDU], vowels: [["الْحَمْدُ", "لِلَّهِ", "قَدْ", "الْعَالَمِينَ"]] });
  await r.say();
  assert.deepEqual(checked(await r.stop()), [3, 0, 1]);
});

test("vowel jobs wait for the listening model, and run in order", async () => {
  holdAsr = true;
  const r = await reciter({ heard: [HAMDU, RAHMAN], vowels: [HAMDU.split(" "), RAHMAN.split(" ")] });
  await r.say();
  await r.say(2);
  heldAsr.shift()!();
  await settle();
  assert.deepEqual(log, ["listen", "listen"], "the second piece is decoded before the first's vowels");
  heldAsr.shift()!();
  await settle();
  assert.deepEqual(log, ["listen", "listen", "vowels", "vowels"]);
  assert.deepEqual(vowelMistakes(await r.stop()), []);
});

// ── The tajweed ear ───────────────────────────────────────────────────────
const SIRAT = "صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ";
const DALLIN = 28; // the last word of the surah
/** Verse 7 as it should sound, and with the six-count madd held for two. */
async function verse7() {
  const words = (readSoundWords(1, (await loadSurah(1)).ayat)).slice(20) as SoundWord[];
  assert.equal(words.length, 9);
  const right = expectedSound(words, [], { munfasil: 2, stop: 4 });
  const madd = right.units.find((u) => u.kind === "lazim")!;
  return { right: right.text, short: right.text.slice(0, madd.start + 2) + right.text.slice(madd.end) };
}
const silentVowels: VowelReply[] = ["failed", "failed"];

test("tajweed: a madd of six held for two is a remark, and the score is the same", async () => {
  const { right, short } = await verse7();
  const said = async (sound: string) => {
    const r = await reciter({ heard: [SIRAT], vowels: silentVowels, tajweed: [sound] });
    await r.say(6);
    return r.stop();
  };
  const good = await said(right);
  assert.deepEqual(good.tajweed!.remarks, []);
  assert.equal(good.tajweed!.places.filter((x) => x.rule === "madd_lazim").length, 1);
  assert.ok(!good.tajweed!.places.some((x) => x.rule === "madd_munfasil"), "at two counts it is not judged, and not counted as checked");
  assert.deepEqual(log, ["listen", "vowels", "tajweed"], "it listens after the others");
  const bad = await said(short);
  assert.deepEqual(bad.tajweed!.remarks.map((x) => [x.refIndex, x.rule]), [[DALLIN, "madd_lazim"]]);
  assert.ok(Math.abs(bad.tajweed!.remarks[0].counts! - 2) < 0.5, `held ${bad.tajweed!.remarks[0].counts} counts`);
  assert.equal(bad.verdict.score, good.verdict.score);
  assert.deepEqual(bad.verdict.mistakes, good.verdict.mistakes);
});

test("tajweed: said again and right the second time, the remark is gone", async () => {
  const { right, short } = await verse7();
  const r = await reciter({ heard: [SIRAT, SIRAT], vowels: silentVowels, tajweed: [short, right] });
  await r.say(6);
  await r.say(6);
  assert.deepEqual((await r.stop()).tajweed!.remarks, []);
});

test("tajweed: a word heard as another word is not judged for its rules", async () => {
  const { short } = await verse7();
  const r = await reciter({ heard: [SIRAT.replace("الضَّالِّينَ", "كِتَاب")], vowels: silentVowels, tajweed: [short] });
  await r.say(6);
  assert.deepEqual((await r.stop()).tajweed?.remarks ?? [], []);
});

test("tajweed: an ear that fails or never answers costs its remarks, not the verdict", async () => {
  for (const reply of ["failed", "silent"] as const) {
    const r = await reciter({ heard: [SIRAT], vowels: silentVowels, tajweed: [reply] });
    await r.say(6);
    const end = await r.stop(31_000);
    assert.equal(end.tajweed, null, reply);
    assert.equal(end.tajweedMissed, reply === "silent" ? "late" : "unclear", reply);
    assert.equal(end.verdict.score, 100, reply);
    tajweedEar.unload();
  }
});

test("tajweed: switched off, no model is loaded", async () => {
  const r = await reciter({ heard: [SIRAT], vowels: silentVowels });
  await r.say(6);
  const end = await r.stop();
  assert.deepEqual([end.tajweed, end.tajweedMissed, tajweedEar.status], [null, null, "idle"]);
  assert.ok(!log.includes("tajweed"));
});

test("tajweed: the ear hears what lies round the piece, not only what the listening model gets", async () => {
  const { right } = await verse7();
  const r = await reciter({ heard: [SIRAT], vowels: silentVowels, tajweed: [right] });
  await r.say(6);
  await r.stop();
  const [asr] = heardLengths.asr;
  const [ear] = heardLengths.tajweed;
  assert.ok(ear > asr + 0.3 * SR, `ear ${ear}, listening model ${asr}`);
  assert.ok(ear <= asr + 0.9 * SR + 1, `ear ${ear}, listening model ${asr}`);
});
