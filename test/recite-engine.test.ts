// The reciting engine end to end in Node: a fake microphone, the real
// segmenter, the real clients (asr.ts, vowels.ts), the real follower and
// verdict; only the two model workers are scripted. What it guards: a piece
// the vowel model never judged is not shown as said with the right vowels.
import { afterEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import { loadSurah } from "../lib/quran";
import { flattenAyat } from "../lib/quran/types";
import { loadCtcText } from "../lib/quran/ctc-text";
import { buildRef } from "../lib/follow/text";
import { bestMarks } from "../lib/follow/follower";
import { encodeWords } from "../lib/follow/vowel-judge";
import { ReciteEngine, type EngineResult, type EngineSnapshot } from "../lib/listen/recite-engine";
import { VOWEL_VOCAB } from "../lib/listen/vowel-pass";
import { asr } from "../lib/listen/asr";
import { vowels } from "../lib/listen/vowels";

const SR = 16000;
type Msg = { type: string; id: number; audio: Float32Array };
type VowelReply = string[] | "failed" | "crash" | "silent";

/** What the two models answer, piece by piece. */
let heardText: string[] = [];
let vowelReplies: VowelReply[] = [];
let vowelDevice = "webgpu";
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

class FakeWorker {
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onerror: (() => void) | null = null;
  private readonly kind: "asr" | "vowel";
  constructor(url: string) {
    this.kind = url.includes("vowel") ? "vowel" : "asr";
  }
  terminate() {
    this.onmessage = null;
  }
  private say(data: unknown) {
    queueMicrotask(() => this.onmessage?.({ data }));
  }
  postMessage(m: Msg) {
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
    log.push("vowels");
    const r = vowelReplies.shift() ?? "silent";
    if (r === "silent") return;
    if (r === "crash") return queueMicrotask(() => this.onerror?.());
    if (r === "failed") return this.say({ type: "logits-failed", id: m.id, message: "out of memory" });
    this.say({ type: "result", id: m.id, ...logitsOf(r), ms: 100 });
  }
}

let feed: (pcm: Float32Array) => void = () => {};
class FakeAudioContext {
  sampleRate = SR;
  state = "running";
  destination = {};
  createMediaStreamSource() {
    return { connect() {}, disconnect() {} };
  }
  createGain() {
    return { gain: { value: 1 }, connect() {} };
  }
  createScriptProcessor() {
    const node = { onaudioprocess: null as null | ((e: unknown) => void), connect() {}, disconnect() {} };
    feed = (pcm) => node.onaudioprocess?.({ inputBuffer: { getChannelData: () => pcm } });
    return node;
  }
  close() {
    return Promise.resolve();
  }
}
Object.assign(globalThis, { window: globalThis, Worker: FakeWorker, AudioContext: FakeAudioContext });
Object.defineProperty(globalThis, "navigator", {
  configurable: true,
  value: { userAgent: "test", mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) } },
});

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

async function reciter(script: { heard: string[]; vowels: VowelReply[] }) {
  heardText = [...script.heard];
  vowelReplies = [...script.vowels];
  log = [];
  const ayat = (await loadSurah(1)).ayat;
  const ctc = await loadCtcText(1);
  const snaps: EngineSnapshot[] = [];
  const engine = new ReciteEngine({
    ref: buildRef(ayat),
    words: flattenAyat(ayat).map((f) => f.word),
    useModel: true,
    vowelWords: ayat.flatMap((a) => ctc[a.number - 1]),
    autoStopMs: null,
    onUpdate: (s) => snaps.push(s),
  });
  assert.equal(await engine.start(), true);
  await settle();
  feed(sound(1, false));
  return {
    engine,
    snaps,
    /** Say one piece: a voice, then a pause that closes it. */
    async say(seconds = 3) {
      feed(sound(seconds, true));
      feed(sound(1.5, false));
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
