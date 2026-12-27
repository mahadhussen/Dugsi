// The tajweed ear as the app uses it: audio in at the microphone, then the
// app's own engine (pieces at the pauses, listening model, follower, joins,
// the ear, the report), in Node. The numbers Dugsi gives come from here.
//
//   npx tsx scripts/eval/tajweed-app.ts [--munfasil 2|4] [--json out.json] <what> ...
//     file:surah[:from-to]   any audio ffmpeg reads (from-to: the verses on screen)
//     directory              whole surahs, SSS.mp3; with --surahs 85,86,…
//
// Not as in the browser: every piece is waited for, so nothing is left out by
// a slow computer. Setup as scripts/eval/vowels.ts.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { feedMic, installBrowser } from "../../test/support/fake-browser";
import { readSoundWords } from "../../test/support/sounds";
import { buildRef } from "../../lib/follow/text";
import { ASR_MODEL } from "../../lib/listen/model";
import { ReciteEngine } from "../../lib/listen/recite-engine";
import { loadSurah } from "../../lib/quran";
import { onWords } from "../../lib/tajweed/piece";
import { listener, pcm, RATE, ROOT } from "./ear";

const arg = (n: string) => (process.argv.includes(`--${n}`) ? process.argv[process.argv.indexOf(`--${n}`) + 1] : null);
interface Heard {
  text: string;
  words: { text: string; start: number; end: number }[];
}
let listen: (a: Float32Array) => Promise<Heard>;
let ear: Awaited<ReturnType<typeof listener>>;

class ModelWorker {
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(private url: string) {}
  terminate() {}
  postMessage(m: { type: string; id: number; audio: Float32Array }) {
    void this.answer(m).then((data) => this.onmessage?.({ data }));
  }
  private async answer(m: { type: string; id: number; audio: Float32Array }) {
    if (m.type === "load") return { type: "ready", device: "wasm" };
    return { type: "result", id: m.id, ...(await (this.url.includes("tajweed") ? ear : listen)(m.audio)), ms: (m.audio.length / RATE) * 1000 };
  }
}

async function setup() {
  ear = await listener();
  const T = createRequire(join(ROOT, ".eval/tjs/package.json"))("@huggingface/transformers");
  T.env.allowRemoteModels = false;
  T.env.localModelPath = join(ROOT, ".eval/models/");
  const asr = await T.pipeline("automatic-speech-recognition", ASR_MODEL.id, {
    dtype: { encoder_model: ASR_MODEL.encoderDtype, decoder_model_merged: ASR_MODEL.decoderDtype },
  });
  const cache = join(ROOT, ".eval/cache");
  mkdirSync(cache, { recursive: true });
  listen = async (audio) => {
    const at = join(cache, `asr-${createHash("sha1").update(new Uint8Array(audio.buffer, audio.byteOffset, audio.byteLength)).digest("hex")}`);
    if (existsSync(at)) return JSON.parse(readFileSync(at, "utf8"));
    const out = await asr(audio, { language: "arabic", task: "transcribe", return_timestamps: "word" });
    const words = ((out.chunks ?? []) as { text: string; timestamp: [number, number | null] }[])
      .filter((c) => Array.isArray(c.timestamp))
      .map((c) => ({ text: c.text.trim(), start: c.timestamp[0] ?? 0, end: c.timestamp[1] ?? c.timestamp[0] ?? 0 }))
      .filter((w) => w.text);
    const heard = { text: String(out.text ?? "").trim(), words };
    writeFileSync(at, JSON.stringify(heard));
    return heard;
  };
  installBrowser(ModelWorker as never);
}

async function recite(surah: number, audio: Float32Array, munfasil: 2 | 4, verses?: [number, number]) {
  let { ayat } = await loadSurah(surah);
  if (verses) ayat = ayat.slice(verses[0] - 1, verses[1]);
  const flat = ayat.flatMap((a) => a.words.map((w, i) => ({ at: `${a.number}:${i + 1}`, word: w.uthmani })));
  const engine = new ReciteEngine({ ref: buildRef(ayat), useModel: true, tajweed: { sounds: readSoundWords(surah, ayat), munfasil }, autoStopMs: null, onUpdate: () => {} });
  if (!(await engine.start())) throw new Error("the engine did not start");
  const quiet = async () => {
    for (;;) {
      await new Promise((r) => setTimeout(r, 1));
      const s = engine.snapshot();
      if (s.model.status === "ready" && !s.waiting) return;
    }
  };
  await quiet();
  for (let i = 0; i < audio.length; i += RATE / 2) {
    feedMic(audio.slice(i, i + RATE / 2));
    await quiet();
  }
  const r = (await engine.stop())!;
  // As the screen does it: only beside a verdict, and on words said right.
  const said = new Set(r.verdict.alignment.words.filter((w) => w.status === "correct" || w.status === "close").map((w) => w.refIndex));
  const report = r.verdict.reliable && r.tajweed ? onWords(r.tajweed, said) : { places: [], remarks: [] };
  return {
    reliable: r.verdict.reliable,
    missed: r.tajweedMissed,
    said: [...said].map((k) => flat[k].at),
    places: report.places.map((p) => ({ ...flat[p.refIndex], rule: p.rule })),
    remarks: report.remarks.map((p) => ({ ...flat[p.refIndex], rule: p.rule, counts: p.counts, margin: p.margin })),
  };
}

async function main() {
  await setup();
  const munfasil = arg("munfasil") === "2" ? 2 : 4;
  const only = arg("surahs")?.split(",").map(Number);
  const args = process.argv.slice(2).filter((a, i, all) => !a.startsWith("--") && !all[i - 1]?.startsWith("--"));
  const takes = args.flatMap((a): { file: string; surah: number; verses?: [number, number] }[] => {
    if (existsSync(a) && statSync(a).isDirectory())
      return readdirSync(a).filter((f) => /^\d{3}\.mp3$/.test(f) && (!only || only.includes(+f.slice(0, 3)))).sort().map((f) => ({ file: join(a, f), surah: +f.slice(0, 3) }));
    const [file, surah, range] = a.split(":");
    return [{ file, surah: +surah, verses: range ? (range.split("-").map(Number) as [number, number]) : undefined }];
  });
  const tally: Record<string, { places: number; remarks: number }> = {};
  const all: unknown[] = [];
  let seconds = 0;
  let without = 0;
  let clean = 0;
  // A second of near silence, as before and after someone taps the microphone.
  let seed = 1;
  const room = () => Float32Array.from({ length: RATE }, () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.0006);
  for (const t of takes) {
    const sound = pcm(t.file);
    const audio = new Float32Array(sound.length + 2 * RATE);
    seed = 1;
    audio.set(room());
    audio.set(sound, RATE);
    audio.set(room(), RATE + sound.length);
    const r = await recite(t.surah, audio, munfasil, t.verses);
    seconds += sound.length / RATE;
    if (!r.places.length) without++;
    if (r.places.length && !r.remarks.length) clean++;
    for (const p of r.places) (tally[p.rule] ??= { places: 0, remarks: 0 }).places++;
    for (const p of r.remarks) tally[p.rule].remarks++;
    const name = t.file.split("/").slice(-2).join("/");
    all.push({ file: name, surah: t.surah, ...r });
    for (const p of r.remarks) console.log(`${name} ${p.at} ${p.word} ${p.rule} margin ${p.margin.toFixed(1)} counts ${p.counts?.toFixed(2)}`);
    if (arg("json")) writeFileSync(arg("json")!, JSON.stringify(all));
  }
  console.log(`${takes.length} recitations, ${(seconds / 60).toFixed(1)} min; ${without} without a tajweed verdict, ${clean} judged with no remark`);
  console.table(tally);
}
void main();
