// What the screen says about how vowels were checked, in words. Pure: the
// counts come from the verdict, the rest from the vowel client.

import type { VowelCheck } from "@/lib/follow/follower";
import { VOWEL_MODEL } from "./vowel-model";

export type VowelDevice = "webgpu" | "wasm" | null;

const WHERE: Record<"webgpu" | "wasm", string> = {
  webgpu: "on your graphics chip (WebGPU)",
  wasm: "on your processor (WebAssembly), which is slow",
};

const words = (n: number) => `${n} word${n === 1 ? "" : "s"}`;

/**
 * The line about vowels, before and while reciting. `quranModel`: the Quran
 * model is what listens; the browser's speech service writes no vowel marks,
 * so with it no vowels are checked. `m`: the vowel model, where it is used (a
 * computer).
 */
export function vowelStatusLine(quranModel: boolean, m: { status: string; percent: number; device: VowelDevice } | null): string | null {
  if (!quranModel) return "Short vowels are not checked while your browser's speech service listens, only the words.";
  if (!m) return "Vowels are judged from what the listening model wrote, which misses about half of the slips.";
  switch (m.status) {
    case "ready":
      return `Vowels are checked against the sound by a second Quran model, ${m.device ? WHERE[m.device] : "on your device"}.${
        m.device === "wasm" ? " What it does not reach in time is judged from what the listening model wrote; the result says how much." : ""
      }`;
    case "loading":
      return `Getting the vowel checker ready… ${m.percent}% (about ${VOWEL_MODEL.approxMb} MB, only once). Until then vowels are judged from what the listening model wrote.`;
    case "failed":
      return "The vowel checker could not run here, so vowels are judged from what the listening model wrote.";
    default:
      return null;
  }
}

/**
 * How this recitation's vowels were checked. `short`: part of them were not
 * checked against the sound although a vowel model was used, or none were
 * checked at all — said in the open, not under the fold.
 */
export function vowelResultLine(
  counts: Record<VowelCheck, number>,
  device: VowelDevice,
): { text: string; short: boolean } | null {
  const { sound, written, none } = counts;
  const total = sound + written + none;
  if (!total) return null;
  if (!sound && !written)
    return { text: "Short vowels (fatha, kasra, damma) were not checked this time, only the words.", short: true };
  const parts: string[] = [];
  if (sound) parts.push(`${sound === total ? "Vowels" : `Vowels of ${sound} of ${words(total)}`} checked against the sound${device ? `, ${WHERE[device].replace(", which is slow", "")}` : ""}.`);
  if (written)
    parts.push(`${sound || none ? `Vowels of ${words(written)}` : "Vowels"} compared only with what the listening model wrote, which misses about half of the slips.`);
  if (none) parts.push(`Vowels of ${words(none)} not checked.`);
  return { text: parts.join(" "), short: none > 0 || (sound > 0 && written > 0) };
}
