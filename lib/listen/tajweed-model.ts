// The model that hears how each sound was made and how long it was held.
//
// Hisnlabs/tajweed-v2 (Apache-2.0, revision b3b0503d), a CTC model that writes
// recitation in 42 phonetic signs (lib/tajweed/sound-text.ts). Dugsi serves the
// file itself: made from the publisher's fp32 graph with only MatMul and Gemm
// in 8 bits, because the publisher's own int8 file cannot be loaded in a
// browser. How it was chosen and measured is in WORKLOG.md, "Tajweedörat".

import { ASR_MODEL } from "./model";
import { ScoreClient } from "./score-client";

export const TAJWEED_MODEL = {
  id: "Hisnlabs/tajweed-v2",
  file: "models/tajweed-v2-u8.onnx",
  sha256: "20c5a33a02bf62a2b2a3a0456230e74f5092a16d0000cb8be5c1885160edbb97",
  bytes: 25902608,
  approxMb: 26,
  /** The longest sound it takes in one go; pieces are cut at 15 s, joins at 30. */
  maxSeconds: 28,
} as const;

export const tajweedEar = new ScoreClient("tajweed-worker.js", () => ({
  model: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/${TAJWEED_MODEL.file}`,
  bytes: TAJWEED_MODEL.bytes,
  // The same runtime as the listening model: its 23 MB file is downloaded once.
  runtime: "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.21.0-dev.20250206-d981b153d3/dist/ort.bundle.min.mjs",
  wasm: `${ASR_MODEL.transformersCdn}/dist/`,
}));
