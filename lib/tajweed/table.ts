// Tajweed rules come from a checked table, not from guessing at the letters:
// lib/quran/rules/<surah>.json, built from cpfair/quran-tajweed (CC BY 4.0,
// changed) on Dugsi's own word positions. See THIRD_PARTY.md.

import type { RuleId, Word } from "@/lib/quran/types";

/** One entry per verse; each names a word (counted from 1) and its rules. */
export type RuleTable = [number, string[]][][];

/** In the table but not rules to colour: how a letter is written or skipped,
 *  nothing the reciter has to do with the voice. */
export const UNCOLOURED = ["hamzat_wasl", "silent"];

const SHADDA = "\u0651";

/**
 * The rules of one word. madd_natural (two counts) is in nearly every verse of
 * a mushaf, so colouring it would drown the rules worth noticing: it is left out
 * unless asked for, and only Al-Fatiha, where a beginner learns it, asks.
 */
export function rulesFor(listed: readonly string[], uthmani: string, { natural = false } = {}): RuleId[] {
  const rules = listed.filter((r) => !UNCOLOURED.includes(r) && (natural || r !== "madd_natural")) as RuleId[];
  // A shadda is one visible mark, so it is read off the text (fallback colour).
  if (uthmani.includes(SHADDA)) rules.push("shaddah");
  return rules;
}

/** Elongation class for the madd-timing check: only the six-count madd. */
export function wordMadd(rules: RuleId[]): Word["madd"] {
  return rules.includes("madd_lazim") ? "lazim" : undefined;
}
