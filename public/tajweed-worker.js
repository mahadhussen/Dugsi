// Dugsi's tajweed worker: the phonetic model (lib/listen/tajweed-model.ts), on
// the device. It only turns audio into per-frame scores for 42 sounds; what
// they mean is decided by plain arithmetic in lib/tajweed/judge.ts.
//
// Messages in:  { type: "load", config }       → "progress"* then "ready" | "failed"
//               { type: "logits", id, audio }  → "result" | "logits-failed"
// Audio is 16 kHz mono Float32Array (transferred).

import { mel } from "./tajweed-mel.js";

const LEAD = 6400; // 0.4 s of quiet on each side: the model was trained with it
const LEAD_FRAMES = 20;
const FILES = "dugsi-tajweed-model-1"; // a new number when the model file changes

let ort = null;
let session = null;
let loading = null;

/** The model file, kept on the device after the first time. */
async function fetchModel(url, bytes) {
  let store = null;
  try {
    store = await caches.open(FILES);
    const kept = await store.match(url);
    if (kept) {
      const data = new Uint8Array(await kept.arrayBuffer());
      if (data.length === bytes) return data;
      await store.delete(url); // cut short, or another file
    }
  } catch {
    store = null; // private browsing: downloaded each time
  }
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`model file: ${res.status}`);
  const data = new Uint8Array(bytes);
  const reader = res.body.getReader();
  let at = 0;
  let shown = -1;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (at + value.length > bytes) throw new Error("model file: longer than expected");
    data.set(value, at);
    at += value.length;
    const percent = Math.floor((100 * at) / bytes);
    if (percent > shown) self.postMessage({ type: "progress", file: url, percent: (shown = percent) });
  }
  if (at !== bytes) throw new Error("model file: cut short");
  await store?.put(url, new Response(data, { headers: { "Content-Type": "application/octet-stream" } })).catch(() => {});
  return data;
}

async function load(config) {
  const [runtime, data] = await Promise.all([import(config.runtime), fetchModel(config.model, config.bytes)]);
  ort = runtime;
  ort.env.wasm.wasmPaths = config.wasm;
  session = await ort.InferenceSession.create(data, { executionProviders: ["wasm"] });
}

async function logits(audio) {
  const padded = new Float32Array(audio.length + 2 * LEAD);
  padded.set(audio, LEAD);
  const m = mel(padded);
  const frames = m.frames - (m.frames % 2);
  let data = m.data;
  if (frames !== m.frames) {
    data = new Float32Array(80 * frames);
    for (let b = 0; b < 80; b++) data.set(m.data.subarray(b * m.frames, b * m.frames + frames), b * frames);
  }
  const out = await session.run({
    mel: new ort.Tensor("float32", data, [1, 80, frames]),
    riwaya: new ort.Tensor("int64", BigInt64Array.from([0n]), [1]), // Hafs
  });
  const [, all, vocab] = out.logprobs.dims;
  // The quiet put before and after is taken off again: frame 0 is sample 0.
  const n = Math.max(0, all - 2 * LEAD_FRAMES);
  return { frames: n, vocab, data: new Float32Array(out.logprobs.data.subarray(LEAD_FRAMES * vocab, (LEAD_FRAMES + n) * vocab)) };
}

self.onmessage = async (e) => {
  const m = e.data;
  if (m.type === "load") {
    if (!loading) loading = load(m.config);
    try {
      await loading;
      const t = performance.now();
      await logits(new Float32Array(16000));
      self.postMessage({ type: "ready", device: "wasm", warmupMs: Math.round(performance.now() - t) });
    } catch (err) {
      loading = null;
      self.postMessage({ type: "failed", message: String((err && err.message) || err) });
    }
    return;
  }
  if (m.type === "logits") {
    const t = performance.now();
    try {
      const r = await logits(m.audio);
      self.postMessage({ type: "result", id: m.id, ...r, ms: Math.round(performance.now() - t) }, [r.data.buffer]);
    } catch (err) {
      self.postMessage({ type: "logits-failed", id: m.id, message: String((err && err.message) || err) });
    }
  }
};
