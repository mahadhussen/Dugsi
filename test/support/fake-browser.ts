// Just enough of a browser for the reciting engine to run in Node: a
// microphone fed by hand, and whatever Worker the caller brings. Used by the
// engine's test (scripted models) and by scripts/eval/vowels.ts (real ones).
//
// Import it before the engine is started; the engine itself is untouched.

export const SAMPLE_RATE = 16000;

let toEngine: ((pcm: Float32Array) => void) | null = null;

/** Microphone samples, 16 kHz mono. */
export function feedMic(pcm: Float32Array): void {
  toEngine?.(pcm);
}

class FakeAudioContext {
  sampleRate = SAMPLE_RATE;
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
    toEngine = (pcm) => node.onaudioprocess?.({ inputBuffer: { getChannelData: () => pcm } });
    return node;
  }
  close() {
    return Promise.resolve();
  }
}

export function installBrowser(worker: new (url: string) => unknown): void {
  Object.assign(globalThis, { window: globalThis, Worker: worker, AudioContext: FakeAudioContext });
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: { userAgent: "node", mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) } },
  });
}
