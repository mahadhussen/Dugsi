// The sound picture the tajweed model reads: Whisper's log-mel, 80 bands every
// 10 ms, but only as long as the audio (no padding to 30 s). Plain JavaScript
// so the worker (tajweed-worker.js) and the tests read the same file.
// Checked against test/fixtures/tajweed/mel.json, made in Python.

const RATE = 16000;
const WIN = 400;
const HOP = 160;
const BANDS = 80;
const BINS = WIN / 2 + 1;

const toMel = (f) => (f >= 1000 ? 15 + (Math.log(f / 1000) * 27) / Math.log(6.4) : (3 * f) / 200);
const toHz = (m) => (m >= 15 ? 1000 * Math.exp((Math.log(6.4) / 27) * (m - 15)) : (200 * m) / 3);

let tables = null;
function setup() {
  if (tables) return tables;
  const window = Float64Array.from({ length: WIN }, (_, n) => 0.5 - 0.5 * Math.cos((2 * Math.PI * n) / WIN));
  const cos = Float64Array.from({ length: WIN }, (_, n) => Math.cos((2 * Math.PI * n) / WIN));
  const sin = Float64Array.from({ length: WIN }, (_, n) => Math.sin((2 * Math.PI * n) / WIN));
  const top = toMel(RATE / 2);
  const edge = Array.from({ length: BANDS + 2 }, (_, i) => toHz((top * i) / (BANDS + 1)));
  // Each band is a triangle over a few neighbouring bins: where it starts, and its weights.
  const bands = Array.from({ length: BANDS }, (_, b) => {
    const weights = [];
    let from = -1;
    for (let k = 0; k < BINS; k++) {
      const f = (k * RATE) / 2 / (BINS - 1);
      const w = Math.max(0, Math.min((f - edge[b]) / (edge[b + 1] - edge[b]), (edge[b + 2] - f) / (edge[b + 2] - edge[b + 1])));
      if (w > 0 && from < 0) from = k;
      if (from >= 0) weights.push((w * 2) / (edge[b + 2] - edge[b]));
    }
    while (weights.length && weights[weights.length - 1] === 0) weights.pop();
    return { from: Math.max(0, from), weights };
  });
  return (tables = { window, cos, sin, bands });
}

/** 16 kHz mono audio → { frames, data }: bands × frames, row by row. */
export function mel(audio) {
  const { window, cos, sin, bands } = setup();
  const n = audio.length;
  const frames = Math.floor(n / HOP);
  const data = new Float32Array(BANDS * frames);
  const half = WIN / 2;
  // The edges are mirrored, as numpy's "reflect" does.
  const at = (i) => audio[i < 0 ? -i : i >= n ? 2 * (n - 1) - i : i] ?? 0;
  const even = new Float64Array(half + 1);
  const odd = new Float64Array(half + 1);
  const power = new Float64Array(BINS);
  let peak = -Infinity;
  for (let t = 0; t < frames; t++) {
    const start = t * HOP - half;
    // A real signal folded round its middle: half the work of a plain DFT.
    even[0] = at(start) * window[0];
    even[half] = at(start + half) * window[half];
    for (let i = 1; i < half; i++) {
      const a = at(start + i) * window[i];
      const b = at(start + WIN - i) * window[WIN - i];
      even[i] = a + b;
      odd[i] = a - b;
    }
    for (let k = 0; k < BINS; k++) {
      let re = even[0];
      let im = 0;
      for (let i = 1, p = k; i <= half; i++) {
        re += even[i] * cos[p];
        im += odd[i] * sin[p];
        p += k;
        if (p >= WIN) p -= WIN;
      }
      power[k] = re * re + im * im;
    }
    for (let b = 0; b < BANDS; b++) {
      const { from, weights } = bands[b];
      let s = 0;
      for (let i = 0; i < weights.length; i++) s += weights[i] * power[from + i];
      const v = Math.log10(Math.max(s, 1e-10));
      if (v > peak) peak = v;
      data[b * frames + t] = v;
    }
  }
  for (let i = 0; i < data.length; i++) data[i] = (Math.max(data[i], peak - 8) + 4) / 4;
  return { frames, data };
}
