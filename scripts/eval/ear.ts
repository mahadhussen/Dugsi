// The tajweed ear outside the browser: the app's own model file and mel, run as
// public/tajweed-worker.js runs them, and what it heard kept in .eval/cache.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import type { LogProbs } from "../../lib/follow/ctc";
import { TAJWEED_MODEL } from "../../lib/listen/tajweed-model";
import { SIGNS } from "../../lib/tajweed/sound-text";

export const ROOT = resolve(__dirname, "../..");
export const RATE = 16000;
const LEAD = 6400;
const VOCAB = SIGNS.length + 1;

export function pcm(file: string): Float32Array {
  if (file.endsWith(".f32")) {
    const b = readFileSync(file);
    return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
  }
  const ff = existsSync("/opt/homebrew/bin/ffmpeg") ? "/opt/homebrew/bin/ffmpeg" : "ffmpeg";
  const b = execFileSync(ff, ["-loglevel", "error", "-i", file, "-ac", "1", "-ar", String(RATE), "-f", "f32le", "-"], { maxBuffer: 1 << 30 });
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
}

/** Scores of a sound, as public/tajweed-worker.js does it. */
export async function listener(): Promise<(audio: Float32Array) => Promise<LogProbs>> {
  const file = join(ROOT, "public", TAJWEED_MODEL.file);
  const sha = createHash("sha256").update(readFileSync(file)).digest("hex");
  if (sha !== TAJWEED_MODEL.sha256) throw new Error(`${file}: SHA-256 ${sha}`);
  const ort = createRequire(join(ROOT, ".eval/tjs/package.json"))("onnxruntime-node");
  const { mel } = await import("../../public/tajweed-mel.js" as string);
  const session = await ort.InferenceSession.create(file, { intraOpNumThreads: 2 });
  const cache = join(ROOT, ".eval/cache");
  mkdirSync(cache, { recursive: true });
  return async (audio) => {
    const at = join(cache, `t2-${createHash("sha1").update(new Uint8Array(audio.buffer, audio.byteOffset, audio.byteLength)).digest("hex")}`);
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
