// The tajweed ear on real audio, with the app's own mel, model file and judge
// (onnxruntime-node instead of the browser's runtime).
//
//   npx tsx scripts/eval/tajweed.ts [--munfasil 2|4] [--json out.json] <what> ...
//     file:surah:from[-to][:first word]   any audio ffmpeg reads
//     directory                           everyayah's names, SSSVVV.mp3, or
//                                         mp3quran.net's, SSS.mp3 with its
//                                         verse times (ayat_timing) in SSS.json
//
// Each file is judged on its own as one breath group of known words: this
// measures the ear, not the follower. Setup as scripts/eval/vowels.ts.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import type { LogProbs } from "../../lib/follow/ctc";
import { TAJWEED_MODEL } from "../../lib/listen/tajweed-model";
import { loadSurah } from "../../lib/quran";
import { readSoundWords } from "../../test/support/sounds";
import { judgeSound, type SoundHearing } from "../../lib/tajweed/judge";
import { HELD_BACK } from "../../lib/tajweed/limits";
import { SIGNS, type SoundWord } from "../../lib/tajweed/sound-text";

const ROOT = resolve(__dirname, "../..");
const RATE = 16000;
const LEAD = 6400;
const VOCAB = SIGNS.length + 1;
const arg = (n: string) => (process.argv.includes(`--${n}`) ? process.argv[process.argv.indexOf(`--${n}`) + 1] : null);

function pcm(file: string): Float32Array {
  if (file.endsWith(".f32")) {
    const b = readFileSync(file);
    return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  }
  const ff = existsSync("/opt/homebrew/bin/ffmpeg") ? "/opt/homebrew/bin/ffmpeg" : "ffmpeg";
  const b = execFileSync(ff, ["-loglevel", "error", "-i", file, "-ac", "1", "-ar", String(RATE), "-f", "f32le", "-"], { maxBuffer: 1 << 30 });
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
}

/** As public/tajweed-worker.js does it. */
async function listener(): Promise<(audio: Float32Array) => Promise<LogProbs>> {
  const file = join(ROOT, "public", TAJWEED_MODEL.file);
  const sha = createHash("sha256").update(readFileSync(file)).digest("hex");
  if (sha !== TAJWEED_MODEL.sha256) throw new Error(`${file}: SHA-256 ${sha}`);
  const ort = createRequire(join(ROOT, ".eval/tjs/package.json"))("onnxruntime-node");
  const { mel } = await import("../../public/tajweed-mel.js" as string);
  const session = await ort.InferenceSession.create(file, { intraOpNumThreads: 2 });
  const cache = join(ROOT, ".eval/cache");
  mkdirSync(cache, { recursive: true });
  return async (audio) => {
    const at = join(cache, `t2-${createHash("sha1").update(new Uint8Array(audio.buffer)).digest("hex")}`);
    let data: Float32Array;
    if (existsSync(at)) {
      const b = readFileSync(at);
      data = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
    } else {
      const padded = new Float32Array(audio.length + 2 * LEAD);
      padded.set(audio, LEAD);
      const m = mel(padded);
      const frames = m.frames - (m.frames % 2);
      const even = new Float32Array(80 * frames);
      for (let b = 0; b < 80; b++) even.set(m.data.subarray(b * m.frames, b * m.frames + frames), b * frames);
      const out = await session.run({
        mel: new ort.Tensor("float32", even, [1, 80, frames]),
        riwaya: new ort.Tensor("int64", BigInt64Array.from([0n]), [1]),
      });
      const all = out.logprobs.dims[1];
      data = new Float32Array(out.logprobs.data.subarray(20 * VOCAB, (all - 20) * VOCAB));
      writeFileSync(at, new Uint8Array(data.buffer));
    }
    return { frames: data.length / VOCAB, vocab: VOCAB, data };
  };
}

interface Clip {
  file: string;
  surah: number;
  from: number;
  to: number;
  word: number;
  /** Seconds of the file, when it holds more than this clip. */
  part?: [number, number];
}
interface VerseTime {
  ayah: number;
  start_time: number;
  end_time: number;
}
function clipsOf(what: string): Clip[] {
  if (existsSync(what) && statSync(what).isDirectory()) {
    const whole = readdirSync(what).filter((f) => /^\d{3}\.json$/.test(f) && existsSync(join(what, f.replace("json", "mp3"))));
    if (whole.length)
      return whole.sort().flatMap((f) =>
        (JSON.parse(readFileSync(join(what, f), "utf8")) as VerseTime[])
          .filter((t) => t.ayah > 0 && t.end_time > t.start_time)
          .map((t) => ({ file: join(what, f.replace("json", "mp3")), surah: +f.slice(0, 3), from: t.ayah, to: t.ayah, word: 0, part: [t.start_time / 1000, t.end_time / 1000] as [number, number] })),
      );
    return readdirSync(what)
      .filter((f) => /^\d{6}\./.test(f) && +f.slice(3, 6) > 0)
      .sort()
      .map((f) => ({ file: join(what, f), surah: +f.slice(0, 3), from: +f.slice(3, 6), to: +f.slice(3, 6), word: 0 }));
  }
  const [file, surah, range, word] = what.split(":");
  const [from, to] = range.split("-").map(Number);
  return [{ file, surah: +surah, from, to: to ?? from, word: +(word ?? 0) }];
}

async function main() {
  const munfasil = arg("munfasil") === "2" ? 2 : 4;
  const listen = await listener();
  const tally: Record<string, { places: number; broken: number }> = {};
  const report: unknown[] = [];
  let seconds = 0;
  let left = 0;
  let open: { file: string; audio: Float32Array } = { file: "", audio: new Float32Array(0) };
  const args = process.argv.slice(2).filter((a, i, all) => !a.startsWith("--") && !all[i - 1]?.startsWith("--"));
  for (const c of args.flatMap(clipsOf)) {
    const words = (readSoundWords(c.surah, (await loadSurah(c.surah)).ayat.slice(c.from - 1, c.to))).slice(c.word).filter((w): w is SoundWord => !!w);
    if (c.file !== open.file) open = { file: c.file, audio: pcm(c.file) };
    const audio = c.part ? open.audio.slice(Math.round(c.part[0] * RATE), Math.round(c.part[1] * RATE)) : open.audio;
    seconds += audio.length / RATE;
    const r: SoundHearing | null =
      words.length && audio.length <= TAJWEED_MODEL.maxSeconds * RATE ? judgeSound(await listen(audio), words, { munfasil }) : null;
    if (!r) left++;
    for (const j of r?.judged ?? []) {
      const t = (tally[j.rule] ??= { places: 0, broken: 0 });
      t.places++;
      if (j.broken) t.broken++;
    }
    report.push({ file: c.file.split("/").slice(-2).join("/"), surah: c.surah, from: c.from, count: r?.count ?? null, difference: r?.difference ?? null, heard: r?.heard ?? null, judged: r?.judged ?? null, vowels: r?.vowels ?? null });
  }
  console.log(`${report.length} clips, ${(seconds / 60).toFixed(1)} min, ${left} not judged`);
  console.table(Object.fromEntries(Object.entries(tally).map(([k, t]) => [k + (HELD_BACK.has(k as never) ? " (held back)" : ""), { ...t, percent: +((100 * t.broken) / t.places).toFixed(2) }])));
  if (arg("json")) writeFileSync(arg("json")!, JSON.stringify(report));
}
void main();
