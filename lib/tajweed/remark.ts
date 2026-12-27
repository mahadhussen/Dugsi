// What the reciter is told about a rule, in words. Pure.

import type { SoundRule } from "./limits";
import { HELD_BACK, LIMITS } from "./limits";
import type { TajweedReport } from "./piece";

/** The rule's name, and what to do, for each rule the ear judges. */
export const SOUND_RULES: Record<SoundRule, { label: string; advice: string }> = {
  madd_natural: { label: "Natural madd", advice: "hold the long vowel for 2 counts" },
  madd_munfasil: { label: "Madd munfaṣil", advice: "you chose to hold it for 4 to 5 counts before the hamza of the next word" },
  madd_muttasil: { label: "Madd muttaṣil", advice: "hold it for 4 to 5 counts before the hamza in the same word" },
  madd_lazim: { label: "Madd lāzim", advice: "hold it for 6 counts" },
  ghunnah: { label: "Ghunnah", advice: "hold the nasal sound for about 2 counts" },
  idgham_ghunnah: { label: "Idghām with ghunnah", advice: "let the noon merge into the next letter, with a nasal sound of about 2 counts" },
  ikhfa: { label: "Ikhfā’", advice: "hide the noon and hold the nasal sound for about 2 counts" },
  iqlab: { label: "Iqlāb", advice: "turn the noon into a hidden meem and hold the nasal sound for about 2 counts" },
  qalqalah: { label: "Qalqalah", advice: "let the letter bounce with a short echo" },
  shaddah: { label: "Shaddah", advice: "lean on the doubled letter, it is two letters in one" },
  idgham: { label: "Idghām without ghunnah", advice: "let the noon disappear into the doubled letter after it" },
};

/** "Madd muttaṣil: hold it for 4 to 5 counts … You held it for about 2." */
export function remarkText(rule: SoundRule, counts: number | null): string {
  const { advice } = SOUND_RULES[rule];
  const sentence = `${advice[0].toUpperCase()}${advice.slice(1)}.`;
  // Under one count, and for a letter's own length, a number says nothing.
  const tell = counts !== null && counts >= 0.75 && LIMITS[rule].counts !== null && rule !== "shaddah" && rule !== "idgham";
  return tell ? `${sentence} You held it for about ${Math.max(1, Math.round(counts))}.` : sentence;
}

/**
 * The line over the remarks. `wanted`: the ear was switched on. Says in the
 * open when nothing was checked, so silence is never taken for "all right".
 */
export function tajweedLine(report: TajweedReport | null, wanted: { status: string; percent: number } | null): string | null {
  if (!wanted) return null;
  const places = report ? Object.values(report.judged).reduce((a, b) => a + b, 0) : 0;
  if (!places) {
    if (wanted.status === "loading") return `Tajweed was not checked this time: its model is still downloading (${wanted.percent}%). It only downloads once.`;
    if (wanted.status === "failed") return "Tajweed was not checked: its model could not run in this browser.";
    if (wanted.status === "browser") return "Tajweed was not checked this time: your browser's speech service listened while the Quran model was still downloading.";
    if (wanted.status === "missing") return "Tajweed was not checked this time: the sounds of this surah had not been fetched.";
    return "Tajweed was not checked in this recitation: it was too short, or not clear enough to judge.";
  }
  const n = report!.remarks.length;
  return `${places} place${places === 1 ? "" : "s"} with a tajweed rule checked. ${n === 0 ? "Nothing to remark on." : n === 1 ? "One to look at." : `${n} to look at.`}`;
}

/** What the ear listens for, for the Options screen and the small print. */
export const JUDGED_RULES = (Object.keys(SOUND_RULES) as SoundRule[]).filter((r) => !HELD_BACK.has(r));
