// What the reciter is told about a rule, in words. Pure.

import type { AppLang } from "@/lib/i18n";
import type { SoundRule } from "./limits";
import { HELD_BACK } from "./limits";
import type { TajweedReport } from "./piece";

/** The rule's name, and what to do, for each rule the ear judges. `least`: the
 *  fewest counts that keep the rule, where a number of counts helps. */
export const SOUND_RULES: Record<SoundRule, { label: string; advice: string; least?: number }> = {
  madd_natural: { label: "Natural madd", advice: "hold the long vowel for 2 counts", least: 2 },
  madd_munfasil: { label: "Madd munfaṣil", advice: "you chose to hold it for 4 to 5 counts before the hamza of the next word", least: 4 },
  madd_muttasil: { label: "Madd muttaṣil", advice: "hold it for 4 to 5 counts before the hamza in the same word", least: 4 },
  madd_lazim: { label: "Madd lāzim", advice: "hold it for 6 counts", least: 6 },
  ghunnah: { label: "Ghunnah", advice: "hold the nasal sound for about 2 counts", least: 2 },
  idgham_ghunnah: { label: "Idghām with ghunnah", advice: "let the noon merge into the next letter, with a nasal sound of about 2 counts", least: 2 },
  ikhfa: { label: "Ikhfā’", advice: "hide the noon and hold the nasal sound for about 2 counts", least: 2 },
  iqlab: { label: "Iqlāb", advice: "turn the noon into a hidden meem and hold the nasal sound for about 2 counts", least: 2 },
  ikhfa_shafawi: { label: "Ikhfā’ shafawī", advice: "hide the meem lightly on the lips and hold the nasal sound for about 2 counts", least: 2 },
  qalqalah: { label: "Qalqalah", advice: "let the letter bounce with a short echo" },
  shaddah: { label: "Shaddah", advice: "lean on the doubled letter, it is two letters in one" },
  idgham: { label: "Idghām without ghunnah", advice: "let the noon at the end of the word before disappear into this doubled letter" },
};

const SOUND_RULES_SV: Record<SoundRule, { label: string; advice: string }> = {
  madd_natural: { label: "Naturlig madd", advice: "håll den långa vokalen i 2 takter" },
  madd_munfasil: { label: "Madd munfaṣil", advice: "du har valt att hålla den i 4 till 5 takter före hamzan i nästa ord" },
  madd_muttasil: { label: "Madd muttaṣil", advice: "håll den i 4 till 5 takter före hamzan i samma ord" },
  madd_lazim: { label: "Madd lāzim", advice: "håll den i 6 takter" },
  ghunnah: { label: "Ghunnah", advice: "håll näsljudet i ungefär 2 takter" },
  idgham_ghunnah: { label: "Idghām med ghunnah", advice: "låt noon smälta in i nästa bokstav, med ett näsljud i ungefär 2 takter" },
  ikhfa: { label: "Ikhfā’", advice: "göm noon och håll näsljudet i ungefär 2 takter" },
  iqlab: { label: "Iqlāb", advice: "gör noon till ett gömt meem och håll näsljudet i ungefär 2 takter" },
  ikhfa_shafawi: { label: "Ikhfā’ shafawī", advice: "göm meem lätt på läpparna och håll näsljudet i ungefär 2 takter" },
  qalqalah: { label: "Qalqalah", advice: "låt bokstaven studsa med ett kort eko" },
  shaddah: { label: "Shaddah", advice: "tryck på den dubbla bokstaven, den är två bokstäver i en" },
  idgham: { label: "Idghām utan ghunnah", advice: "låt noon sist i ordet före försvinna in i den här dubbla bokstaven" },
};

export const soundRuleLabel = (rule: SoundRule, lang: AppLang = "en"): string => (lang === "sv" ? SOUND_RULES_SV : SOUND_RULES)[rule].label;

/** "Madd muttaṣil: hold it for 4 to 5 counts … You held it for about 2."
 *  The number is left out when, rounded, it would satisfy the advice: the
 *  remark then rests on how it sounded, not on the count. */
export function remarkText(rule: SoundRule, counts: number | null, lang: AppLang = "en"): string {
  const { least } = SOUND_RULES[rule];
  const { advice } = (lang === "sv" ? SOUND_RULES_SV : SOUND_RULES)[rule];
  const sentence = `${advice[0].toUpperCase()}${advice.slice(1)}.`;
  // Under one count a number says nothing.
  if (counts === null || counts < 0.75 || least === undefined) return sentence;
  const about = Math.max(1, Math.round(counts));
  if (about >= least) return sentence;
  return `${sentence} ${lang === "sv" ? `Du höll den i ungefär ${about}.` : `You held it for about ${about}.`}`;
}

/** Why nothing was checked, in words the reciter can act on. */
export type TajweedMissed =
  | "off" // the Quran model is switched off
  | "saver" // the phone or browser asks to save data
  | "sounds" // this surah's sounds were not fetched
  | "browser" // the browser's speech service listened, not the Quran model
  | "loading" // the ear is still downloading
  | "failed" // the ear could not be fetched or started
  | "late" // the ear did not finish in time
  | "verse" // a verse the ear has no sounds for
  | "unclear"; // heard, but nothing in it could be judged

const MISSED: Record<TajweedMissed, string> = {
  off: "Tajweed was not checked: it needs the Quran listening model, which is switched off in Options.",
  saver: "Tajweed was not checked: your device asks to save data, so its model was not downloaded.",
  sounds: "Tajweed was not checked this time: the sounds of this surah had not been fetched.",
  browser: "Tajweed was not checked this time: your browser's speech service listened, and tajweed needs the Quran model.",
  loading: "Tajweed was not checked this time: its model is still downloading. It only downloads once.",
  failed: "Tajweed was not checked: its model could not be fetched or started.",
  late: "Tajweed was not checked this time: the check did not finish in time on this device.",
  verse: "Tajweed was not checked: Dugsi cannot check this verse yet.",
  unclear: "Tajweed was not checked in this recitation: it was too short, or not clear enough to judge.",
};

const MISSED_SV: Record<TajweedMissed, string> = {
  off: "Tajwid kontrollerades inte: det kräver Koranmodellen som lyssnar, och den är avstängd i inställningarna.",
  saver: "Tajwid kontrollerades inte: din enhet vill spara data, så modellen laddades inte ner.",
  sounds: "Tajwid kontrollerades inte den här gången: ljuden för den här suran hade inte hämtats.",
  browser: "Tajwid kontrollerades inte den här gången: webbläsarens taltjänst lyssnade, och tajwid kräver Koranmodellen.",
  loading: "Tajwid kontrollerades inte den här gången: modellen laddas fortfarande ner. Det görs bara en gång.",
  failed: "Tajwid kontrollerades inte: modellen gick inte att hämta eller starta.",
  late: "Tajwid kontrollerades inte den här gången: kontrollen hann inte klart på den här enheten.",
  verse: "Tajwid kontrollerades inte: Dugsi kan inte kontrollera den här versen än.",
  unclear: "Tajwid kontrollerades inte den här gången: det var för kort eller för otydligt för att bedöma.",
};

/**
 * The line over the remarks. `missed`: why nothing was checked, null when the
 * ear was not asked for. Says in the open when nothing was checked, so silence
 * is never taken for "all right".
 */
export function tajweedLine(report: TajweedReport | null, missed: TajweedMissed | null, lang: AppLang = "en"): string | null {
  const places = report?.places.length ?? 0;
  if (!places) return missed && (lang === "sv" ? MISSED_SV : MISSED)[missed];
  const n = report!.remarks.length;
  if (lang === "sv")
    return `${places} ${places === 1 ? "ställe" : "ställen"} med en tajwidregel kontrollerades. ${n === 0 ? "Inget att anmärka på." : n === 1 ? "Ett att titta på." : `${n} att titta på.`}`;
  return `${places} place${places === 1 ? "" : "s"} with a tajweed rule checked. ${n === 0 ? "Nothing to remark on." : n === 1 ? "One to look at." : `${n} to look at.`}`;
}

/** What the ear listens for, for the Options screen and the small print. */
export const JUDGED_RULES = (Object.keys(SOUND_RULES) as SoundRule[]).filter((r) => !HELD_BACK.has(r));
