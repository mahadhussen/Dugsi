// The vowels as Dugsi judges them, on real audio. The app's own engine
// (lib/listen/recite-engine.ts) runs here in Node: segmenter, listening model,
// follower with its joins, vowel model, book, verdict. A piece is judged on
// the words the follower placed it on.
//
// What still differs from the app, so a number here is not quite the app's:
//   • both models run on onnxruntime-node (CPU), not onnxruntime-web (WebGPU
//     or WASM): the same pinned weights, other arithmetic;
//   • audio files are fed to the microphone, not a voice in a room through a
//     device's echo and noise handling;
//   • every piece is waited for, so nothing is left unjudged by slowness.
//
// Setup (local only, .eval/ is ignored by git):
//   npm i --prefix .eval/tjs @huggingface/transformers@3.3.3
//   download the files of VOWEL_MODEL (lib/listen/vowel-model.ts) and ASR_MODEL
//   (lib/listen/model.ts) at their revisions into .eval/models/<id>/; the
//   graphs' SHA-256 are checked here before anything is measured
// Run:
//   npx tsx scripts/eval/vowels.ts [--whole] [--manifest m.json] [--json out.json] <what> ...
// where <what> is
//   file:surah[:from[-to]]  any audio ffmpeg reads (all of the surah by default)
//   directory               everyayah's names, SSSVVV.mp3: verses that follow
//                           each other are recited as one take
// --whole scores each file in one go against its verses with isti'adha and
// basmala before them, without the listening model (how rounds up to
// 2026-10-27 were measured). Kept to compare with those numbers only.
//
// What the models gave is kept in .eval/cache/, so judging again is quick.
//
// A manifest lists the mistakes each file holds, to count caught and false:
//   { "file.wav": [{ "verse": 2, "word": 0, "heard": "a" }] }  (word: index in the verse)
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { logSoftmax } from "../../lib/follow/ctc";
import type { FollowState } from "../../lib/follow/follower";
import { buildRef } from "../../lib/follow/text";
import { heardWords, weighVowels, VOWEL_MARGIN } from "../../lib/follow/vowel-judge";
import { verdictOf, type Verdict } from "../../lib/follow/verdict";
import { ASR_MODEL } from "../../lib/listen/model";
import { ReciteEngine } from "../../lib/listen/recite-engine";
import { VOWEL_MODEL } from "../../lib/listen/vowel-model";
import { pieceVowelWords, VOWEL_VOCAB } from "../../lib/listen/vowel-pass";
import { loadSurah } from "../../lib/quran";
import { loadCtcText } from "../../lib/quran/ctc-text";
import { flattenAyat } from "../../lib/quran/types";
import { feedMic, installBrowser, SAMPLE_RATE } from "../../test/support/fake-browser";

const ROOT = resolve(__dirname, "../..");
const CACHE = join(ROOT, ".eval/cache");
const ISTIADHA = "أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ".split(" ");
const BASMALA = "بِسْمِ اللَّهِ الرَّحْمَـٰنِ الرَّحِيمِ".split(" ");
const WITH_VALUE = ["--manifest", "--json"];

function flag(name: string): string | null {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : null;
}

function pcm(file: string): Float32Array {
  const ff = existsSync("/opt/homebrew/bin/ffmpeg") ? "/opt/homebrew/bin/ffmpeg" : "ffmpeg";
  const buf = execFileSync(ff, ["-loglevel", "error", "-i", file, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], { maxBuffer: 1 << 30 });
  return new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
}

interface Job {
  name: string;
  voice: string;
  files: string[];
  surah: number;
  from: number;
  to: number | null;
}
interface Slip {
  verse: number;
  word: number;
  heard: string;
}

function jobsOf(arg: string): Job[] {
  if (existsSync(arg) && statSync(arg).isDirectory()) {
    const out: Job[] = [];
    for (const f of readdirSync(arg).filter((x) => /^\d{6}\./.test(x)).sort()) {
      const surah = Number(f.slice(0, 3));
      const v = Number(f.slice(3, 6));
      const last = out.at(-1);
      if (last?.surah === surah && last.to === v - 1) {
        last.files.push(join(arg, f));
        last.to = v;
      } else out.push({ name: "", voice: basename(resolve(arg)), files: [join(arg, f)], surah, from: v, to: v });
    }
    return out.map((j) => ({ ...j, name: `${j.voice} ${j.surah}:${j.from}-${j.to}` }));
  }
  const [file, surah, range] = arg.split(":");
  const [from, to] = range ? range.split("-").map(Number) : [1, null];
  return [{ name: basename(file), voice: basename(dirname(resolve(file))), files: [file], surah: Number(surah), from, to: range ? (to ?? from) : null }];
}

/** The graphs measured must be the graphs the app downloads. */
function checkModel(m: { id: string; sha256: Record<string, string> }) {
  for (const [file, want] of Object.entries(m.sha256)) {
    const got = createHash("sha256").update(readFileSync(join(ROOT, ".eval/models", m.id, file))).digest("hex");
    if (got !== want) throw new Error(`${m.id} ${file}: SHA-256 ${got}, expected ${want}`);
  }
}

// ── The models, answering as the app's workers do ─────────────────────────

interface Heard {
  text: string;
  words: { text: string; start: number; end: number }[];
}
interface Logits {
  frames: number;
  vocab: number;
  data: Float32Array;
}
let listen: (audio: Float32Array) => Promise<Heard>;
let score: (audio: Float32Array) => Promise<Logits>;
/** What the vowel model gave for this take, in the order it was asked. */
let scored: Logits[] = [];

const keyOf = (kind: string, audio: Float32Array) =>
  join(CACHE, `${kind}-${createHash("sha1").update(new Uint8Array(audio.buffer, audio.byteOffset, audio.byteLength)).digest("hex")}`);

async function loadModels(listening: boolean) {
  mkdirSync(CACHE, { recursive: true });
  const T = createRequire(join(ROOT, ".eval/tjs/package.json"))("@huggingface/transformers");
  T.env.allowRemoteModels = false;
  T.env.localModelPath = join(ROOT, ".eval/models/");
  checkModel(VOWEL_MODEL);
  const model = await T.AutoModelForCTC.from_pretrained(VOWEL_MODEL.id, { dtype: VOWEL_MODEL.dtype });
  const proc = await T.AutoProcessor.from_pretrained(VOWEL_MODEL.id);
  score = async (audio) => {
    const at = keyOf(VOWEL_MODEL.revision.slice(0, 7), audio);
    if (existsSync(at)) {
      const b = readFileSync(at);
      const data = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
      const vocab = Object.keys(VOWEL_MODEL.vocab).length;
      return { frames: data.length / vocab, vocab, data };
    }
    const out = await model(await proc(audio));
    const [, frames, vocab] = out.logits.dims;
    const data = new Float32Array(out.logits.data);
    writeFileSync(at, new Uint8Array(data.buffer));
    return { frames, vocab, data };
  };
  if (!listening) return;
  checkModel(ASR_MODEL);
  const asr = await T.pipeline("automatic-speech-recognition", ASR_MODEL.id, {
    dtype: { encoder_model: ASR_MODEL.encoderDtype, decoder_model_merged: ASR_MODEL.decoderDtype },
  });
  // As public/asr-worker.js.
  listen = async (audio) => {
    const at = keyOf(ASR_MODEL.revision.slice(0, 7), audio);
    if (existsSync(at)) return JSON.parse(readFileSync(at, "utf8"));
    const out = await asr(audio, { language: "arabic", task: "transcribe", return_timestamps: "word" });
    const words = (out.chunks ?? [])
      .filter((c: any) => c && Array.isArray(c.timestamp))
      .map((c: any) => ({ text: String(c.text || "").trim(), start: c.timestamp[0] ?? 0, end: c.timestamp[1] ?? c.timestamp[0] ?? 0 }))
      .filter((w: { text: string }) => w.text.length > 0);
    const heard = { text: String(out.text || "").trim(), words };
    writeFileSync(at, JSON.stringify(heard));
    return heard;
  };
}

class NodeWorker {
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(private readonly url: string) {}
  terminate() {}
  postMessage(m: { type: string; id: number; audio: Float32Array }) {
    void this.answer(m).then((data) => this.onmessage?.({ data }));
  }
  private async answer(m: { type: string; id: number; audio: Float32Array }) {
    if (m.type === "load") return { type: "ready", device: "wasm" };
    // Said to take as long as the audio: then the engine asks for no
    // provisional decodes, which never enter the verdict.
    const ms = (m.audio.length / SAMPLE_RATE) * 1000;
    if (this.url.includes("vowel")) {
      const r = await score(m.audio);
      scored.push(r);
      return { type: "result", id: m.id, ...r, ms };
    }
    return { type: "result", id: m.id, ...(await listen(m.audio)), ms };
  }
}

// ── One take ──────────────────────────────────────────────────────────────

interface Alarm {
  verse: number;
  word: number;
  text: string;
  said: string;
  heard: string;
  margin: number | null;
}
interface Result {
  heard: string[];
  /** Words by how their vowels were checked, as the app's screen counts them. */
  checked: Verdict["vowels"];
  vowels: number;
  found: Alarm[];
  /** The same take without the vowel model, as on a phone. */
  phone: Alarm[];
  /** Words called wrong or skipped by their letters. */
  letters: { wrong: number; skipped: number; unclear: number };
  /** Every margin above 0. */
  high: { at: string; margin: number }[];
  highest: number;
}

async function recite(job: Job, audio: Float32Array): Promise<Result> {
  const ayat = (await loadSurah(job.surah)).ayat;
  const ctc = await loadCtcText(job.surah);
  const ref = buildRef(ayat);
  const words = flattenAyat(ayat).map((f) => f.word);
  const vowelWords = ayat.flatMap((a) => ctc[a.number - 1]);
  scored = [];
  let follow!: FollowState;
  const engine = new ReciteEngine({
    ref,
    words,
    from: job.from > 1 ? ref.verseFirst.get(job.from) : undefined,
    useModel: true,
    vowelWords,
    autoStopMs: null,
    onUpdate: (s) => (follow = s.follow),
  });
  if (!(await engine.start())) throw new Error("the engine did not start");
  const idle = async () => {
    for (;;) {
      await new Promise((r) => setTimeout(r, 5));
      const s = engine.snapshot();
      if (s.vowelModel?.status === "ready" && s.model.status === "ready" && !s.waiting && !s.follow.vowels?.pending.size) return;
    }
  };
  await idle();
  const step = SAMPLE_RATE / 2;
  for (let i = 0; i < audio.length; i += step) {
    feedMic(audio.slice(i, i + step));
    await idle();
  }
  const { verdict } = (await engine.stop())!;

  const alarm = (m: Verdict["mistakes"][number], margin: number | null): Alarm => ({
    verse: ref.ayah[m.refIndex],
    word: ref.inAyah[m.refIndex],
    text: vowelWords[m.refIndex],
    said: m.heard ?? "",
    heard: m.vowel!.heard,
    margin,
  });
  // The margins behind the judgements: the book keeps findings only.
  const best = new Map<number, number>();
  const high: Result["high"] = [];
  let vowels = 0;
  let highest = -Infinity;
  [...follow.vowels!.pieces.keys()].forEach((id, i) => {
    const piece = follow.pieces.find((p) => p.input.id === id);
    const pw = piece && pieceVowelWords(piece, vowelWords, ref.ayah);
    if (!pw) return; // judged, then replaced by a join
    const r = scored[i];
    for (const m of weighVowels(logSoftmax(r.data, r.frames, r.vocab), pw.words, VOWEL_VOCAB, { verseEnds: pw.verseEnds }).margins) {
      const k = pw.owner[m.word];
      vowels += 0.5; // two other vowels tried for each
      best.set(k, Math.max(best.get(k) ?? -Infinity, m.margin));
      highest = Math.max(highest, m.margin);
      if (m.margin > 0) high.push({ at: `${ref.ayah[k]}:${ref.inAyah[k] + 1} ${pw.words[m.word]} ${m.want}→${m.alt}`, margin: m.margin });
    }
  });
  const bad = (v: Verdict) => v.mistakes.filter((m) => m.vowel);
  const count = (st: string) => verdict.alignment.words.filter((w) => w.status === st).length;
  return {
    heard: follow.pieces.map((p) => `[${p.kind === "aligned" ? `${p.align!.start}-${p.align!.end}` : p.kind}] ${p.input.text}`),
    checked: verdict.vowels,
    vowels,
    found: bad(verdict).map((m) => alarm(m, best.get(m.refIndex) ?? null)),
    phone: bad(verdictOf({ ...follow, vowels: undefined }, { words, engine: "eval" })).map((m) => alarm(m, null)),
    letters: { wrong: count("wrong") - bad(verdict).length, skipped: count("missing"), unclear: count("unclear") },
    high,
    highest,
  };
}

/** The whole file in one go against its verses, formulas before them. */
async function whole(job: Job, audio: Float32Array): Promise<Result> {
  const ctc = await loadCtcText(job.surah);
  const said = [...ISTIADHA, ...(job.surah === 1 || job.surah === 9 ? [] : BASMALA)];
  const words = said.map((text, i) => ({ text, verse: 0, word: i }));
  for (let v = job.from; v <= (job.to ?? ctc.length); v++)
    ctc[v - 1].forEach((w, i) => w.split(" ").filter(Boolean).forEach((text) => words.push({ text, verse: v, word: i })));
  const verseEnds = new Set(
    words.map((_, i) => i).filter((i) => i === words.length - 1 || words[i + 1].verse !== words[i].verse || (words[i].verse === 0 && i === ISTIADHA.length - 1)),
  );
  const r = await score(audio);
  const lp = logSoftmax(r.data, r.frames, r.vocab);
  const w = weighVowels(lp, words.map((x) => x.text), VOWEL_VOCAB, { verseEnds });
  const judged = new Set(w.margins.map((m) => m.word)).size;
  return {
    heard: [heardWords(lp, VOWEL_VOCAB).join(" ")],
    checked: { sound: judged, written: 0, none: 0 },
    vowels: w.margins.length / 2,
    found: w.findings.map((f) => ({ verse: words[f.word].verse, word: words[f.word].word, text: words[f.word].text, said: f.said, heard: f.heard, margin: f.margin })),
    phone: [],
    letters: { wrong: 0, skipped: 0, unclear: 0 },
    high: w.margins.filter((m) => m.margin > 0).map((m) => ({ at: `${words[m.word].verse}:${words[m.word].word + 1} ${words[m.word].text}`, margin: m.margin })),
    highest: Math.max(-Infinity, ...w.margins.map((m) => m.margin)),
  };
}

// ── The count ─────────────────────────────────────────────────────────────

const zero = () => ({ takes: 0, minutes: 0, sound: 0, written: 0, none: 0, vowels: 0, alarms: 0, caught: 0, missed: 0, phoneAlarms: 0, phoneCaught: 0, wrong: 0, skipped: 0, unclear: 0 });
type Tally = ReturnType<typeof zero>;

async function main() {
  const wholeFiles = process.argv.includes("--whole");
  await loadModels(!wholeFiles);
  installBrowser(NodeWorker);
  const manifest: Record<string, Slip[]> = flag("manifest") ? JSON.parse(readFileSync(flag("manifest")!, "utf8")) : {};
  const jobs = process.argv
    .slice(2)
    .filter((a, i, all) => !a.startsWith("--") && !WITH_VALUE.includes(all[i - 1]))
    .flatMap(jobsOf);
  const report: unknown[] = [];
  const voices = new Map<string, Tally>();
  for (const job of jobs) {
    const parts = job.files.map(pcm);
    const audio = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
    parts.reduce((at, p) => (audio.set(p, at), at + p.length), 0);
    const r = await (wholeFiles ? whole : recite)(job, audio);
    const want = manifest[basename(job.files[0])] ?? [];
    const is = (m: Slip) => (f: Alarm) => m.verse === f.verse && m.word === f.word && m.heard === f.heard;
    const right = (f: Alarm) => want.some((m) => is(m)(f));
    const t = voices.get(job.voice) ?? zero();
    voices.set(job.voice, t);
    t.takes++;
    t.minutes += audio.length / SAMPLE_RATE / 60;
    t.sound += r.checked.sound;
    t.written += r.checked.written;
    t.none += r.checked.none;
    t.vowels += r.vowels;
    t.caught += want.filter((m) => r.found.some(is(m))).length;
    t.missed += want.filter((m) => !r.found.some(is(m))).length;
    t.alarms += r.found.filter((f) => !right(f)).length;
    t.phoneCaught += want.filter((m) => r.phone.some(is(m))).length;
    t.phoneAlarms += r.phone.filter((f) => !right(f)).length;
    t.wrong += r.letters.wrong;
    t.skipped += r.letters.skipped;
    t.unclear += r.letters.unclear;
    console.log(`\n${job.name}  ${(audio.length / SAMPLE_RATE).toFixed(1)} s; words checked against the sound ${r.checked.sound}, the writing ${r.checked.written}, not at all ${r.checked.none}`);
    for (const h of r.heard) console.log(`  ${h}`);
    for (const f of r.found) console.log(`  ${right(f) ? "CAUGHT" : "FALSE "} ${f.verse}:${f.word + 1} ${f.text} → ${f.said} ${f.margin === null ? "(from the writing)" : `margin ${f.margin.toFixed(1)}`}`);
    for (const m of want.filter((x) => !r.found.some(is(x)))) console.log(`  MISSED ${m.verse}:${m.word + 1} (said ${m.heard})`);
    for (const f of r.phone.filter((x) => !right(x))) console.log(`  phone: FALSE ${f.verse}:${f.word + 1} ${f.text} → ${f.said}`);
    for (const h of r.high) console.log(`  margin above 0: ${h.at} ${h.margin.toFixed(1)}`);
    report.push({ ...job, files: job.files.length, seconds: audio.length / SAMPLE_RATE, ...r });
  }
  const line = (name: string, t: Tally) =>
    `${name}: ${t.takes} takes, ${t.minutes.toFixed(1)} min; words: ${t.sound} against the sound (${Math.round(t.vowels)} vowels), ${t.written} the writing, ${t.none} not; false alarms ${t.alarms}` +
    (t.caught + t.missed ? `; caught ${t.caught}, missed ${t.missed}` : "") +
    (wholeFiles ? "" : ` | without the vowel model: false alarms ${t.phoneAlarms}${t.caught + t.missed ? `, caught ${t.phoneCaught}` : ""} | letters: wrong ${t.wrong}, skipped ${t.skipped}, unclear ${t.unclear}`);
  console.log(`\nmargin > ${VOWEL_MARGIN} is a wrong vowel; ${wholeFiles ? "whole files" : "through the app's engine"}`);
  const all = zero();
  for (const [name, t] of voices) {
    console.log(line(name, t));
    for (const k of Object.keys(all) as (keyof Tally)[]) all[k] += t[k];
  }
  if (voices.size > 1) console.log(line("ALL", all));
  if (flag("json")) writeFileSync(flag("json")!, JSON.stringify({ voices: Object.fromEntries(voices), all, takes: report }, null, 1));
}
void main();
