// What the screen says about how vowels were checked, in words. Pure: the
// counts come from the verdict, the rest from the vowel client.

import type { AppLang } from "@/lib/i18n";
import type { VowelCheck } from "@/lib/follow/follower";
import { VOWEL_MODEL } from "./vowel-model";

export type VowelDevice = "webgpu" | "wasm" | null;

const WHERE: Record<"webgpu" | "wasm", string> = {
  webgpu: "on your graphics chip (WebGPU)",
  wasm: "on your processor (WebAssembly), which is slow",
};

const WHERE_SV: Record<"webgpu" | "wasm", string> = {
  webgpu: "på grafikkretsen (WebGPU)",
  wasm: "på processorn (WebAssembly), vilket går långsamt",
};

const words = (n: number) => `${n} word${n === 1 ? "" : "s"}`;

/**
 * The line about vowels, before and while reciting. `quranModel`: the Quran
 * model is what listens; the browser's speech service writes no vowel marks,
 * so with it no vowels are checked. `m`: the vowel model, where it is used (a
 * computer).
 */
export function vowelStatusLine(quranModel: boolean, m: { status: string; percent: number; device: VowelDevice } | null, lang: AppLang = "en"): string | null {
  const sv = lang === "sv";
  if (!quranModel)
    return sv
      ? "Korta vokaler kontrolleras inte när webbläsarens taltjänst lyssnar, bara orden."
      : "Short vowels are not checked while your browser's speech service listens, only the words.";
  if (!m)
    return sv
      ? "Vokalerna bedöms efter det lyssnarmodellen skrev, och den missar många fel."
      : "Vowels are judged from what the listening model wrote, which misses many slips.";
  switch (m.status) {
    case "ready":
      if (sv)
        return `Vokalerna kontrolleras mot ljudet av en andra Koranmodell, ${m.device ? WHERE_SV[m.device] : "på din enhet"}.${
          m.device === "wasm" ? " Det den inte hinner med bedöms efter det lyssnarmodellen skrev. Resultatet säger hur mycket." : ""
        }`;
      return `Vowels are checked against the sound by a second Quran model, ${m.device ? WHERE[m.device] : "on your device"}.${
        m.device === "wasm" ? " What it does not reach in time is judged from what the listening model wrote; the result says how much." : ""
      }`;
    case "loading":
      return sv
        ? `Gör vokalkontrollen klar… ${m.percent} % (ungefär ${VOWEL_MODEL.approxMb} MB, bara en gång). Tills dess bedöms vokalerna efter det lyssnarmodellen skrev.`
        : `Getting the vowel checker ready… ${m.percent}% (about ${VOWEL_MODEL.approxMb} MB, only once). Until then vowels are judged from what the listening model wrote.`;
    case "failed":
      return sv
        ? "Vokalkontrollen gick inte att köra här, så vokalerna bedöms efter det lyssnarmodellen skrev."
        : "The vowel checker could not run here, so vowels are judged from what the listening model wrote.";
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
  lang: AppLang = "en",
): { text: string; short: boolean } | null {
  const { sound, written, none } = counts;
  const total = sound + written + none;
  if (!total) return null;
  const sv = lang === "sv";
  if (!sound && !written)
    return {
      text: sv
        ? "Korta vokaler (fatha, kasra, damma) kontrollerades inte den här gången, bara orden."
        : "Short vowels (fatha, kasra, damma) were not checked this time, only the words.",
      short: true,
    };
  const parts: string[] = [];
  if (sound)
    parts.push(
      sv
        ? `${sound === total ? "Vokalerna" : `Vokalerna i ${sound} av ${total} ord`} kontrollerades mot ljudet${device ? `, ${WHERE_SV[device].replace(", vilket går långsamt", "")}` : ""}.`
        : `${sound === total ? "Vowels" : `Vowels of ${sound} of ${words(total)}`} checked against the sound${device ? `, ${WHERE[device].replace(", which is slow", "")}` : ""}.`,
    );
  if (written)
    parts.push(
      sv
        ? `${sound || none ? `Vokalerna i ${written} ord` : "Vokalerna"} jämfördes bara med det lyssnarmodellen skrev, och den missar många fel.`
        : `${sound || none ? `Vowels of ${words(written)}` : "Vowels"} compared only with what the listening model wrote, which misses many slips.`,
    );
  if (none) parts.push(sv ? `Vokalerna i ${none} ord kontrollerades inte.` : `Vowels of ${words(none)} not checked.`);
  return { text: parts.join(" "), short: none > 0 || (sound > 0 && written > 0) };
}
