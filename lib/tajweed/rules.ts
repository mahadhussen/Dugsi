import type { RuleId } from "@/lib/quran/types";

export interface RuleMeta {
  id: RuleId;
  label: string;
  /** Class that colours the Arabic letters. */
  color: string;
  /** The same colour for the legend swatch and label. */
  swatch: string;
  description: string;
}

// The colours live in app/globals.css (one set for light, one for dark), so
// their contrast can be checked from one place (scripts/tajweed-contrast.ts).
const rule = (id: RuleId, label: string, description: string): RuleMeta => {
  const name = `tj-${id.replace(/_/g, "-")}`;
  return { id, label, color: name, swatch: `rgb(var(--${name}))`, description };
};

// Colours loosely follow colour-coded tajweed Mushafs: madd red to rose by
// length, the nasal family green, qalqalah blue, silent letters grey.
export const RULES: Record<RuleId, RuleMeta> = {
  madd_lazim: rule("madd_lazim", "Madd Lāzim", "Obligatory long madd held for 6 counts — as in 'aḍ-ḍāāāllīn' or 'Alif Lām Mīm'."),
  madd_muttasil: rule("madd_muttasil", "Madd Muttaṣil", "A long vowel before a hamza in the same word (e.g. as-samā’): 4 to 5 counts."),
  madd_munfasil: rule("madd_munfasil", "Madd Munfaṣil", "A long vowel at the end of a word before a hamza that starts the next (e.g. yā ayyuhā): 4 to 5 counts; two is also a known way of reading."),
  madd_aarid: rule("madd_aarid", "Madd ‘Āriḍ", "A long vowel before the last letter of a word: 2, 4 or 6 counts when you stop."),
  madd_natural: rule("madd_natural", "Madd (natural)", "A long vowel held for 2 counts, here where it is written as a small letter. Coloured in Al-Fatiha only."),
  ghunnah: rule("ghunnah", "Ghunnah", "Nasal sound (~2 counts) on a doubled noon or meem."),
  ikhfa: rule("ikhfa", "Ikhfā’", "Noon sākin or tanwīn before one of fifteen letters: the noon is hidden, with a nasal sound."),
  iqlab: rule("iqlab", "Iqlāb", "Noon sākin or tanwīn before bā’ turns into a hidden meem, with a nasal sound."),
  idgham_ghunnah: rule("idgham_ghunnah", "Idghām with ghunnah", "Noon sākin or tanwīn merges into a following yā’, noon, meem or wāw, with a nasal sound."),
  idgham: rule("idgham", "Idghām", "A letter merges into the next: noon sākin or tanwīn before lām or rā’ with no nasal sound, and some pairs of close letters (e.g. qad tabayyana)."),
  ikhfa_shafawi: rule("ikhfa_shafawi", "Ikhfā’ shafawī", "Meem sākin before bā’: hidden on the lips, with a nasal sound."),
  idgham_shafawi: rule("idgham_shafawi", "Idghām shafawī", "Meem sākin merges into a following meem, with a nasal sound."),
  lam_jalalah: rule("lam_jalalah", "Lām of Allah", "The lām in the name 'Allah' — heavy after a fatḥa or ḍamma, light after a kasra."),
  sun_letter: rule("sun_letter", "Sun letter (lām shamsiyya)", "The 'al-' lām is silent; the following letter is doubled (e.g. ar-Raḥmān)."),
  moon_letter: rule("moon_letter", "Moon letter (lām qamariyya)", "The 'al-' lām is clearly pronounced (e.g. al-Ḥamd)."),
  qalqalah: rule("qalqalah", "Qalqalah", "A slight echo/bounce on ق\u00a0ط\u00a0ب\u00a0ج\u00a0د when they carry a sukūn or you stop on them."),
  tafkheem: rule("tafkheem", "Tafkhīm (heavy)", "Emphatic letters (ṣ, ḍ, ṭ, ...) recited full and heavy. Marked in Al-Fatiha."),
  shaddah: rule("shaddah", "Shaddah", "A doubled consonant — pronounced with stress."),
};

/** A word takes one colour: that of its first rule in this order. */
export const PRIORITY: RuleId[] = [
  "madd_lazim",
  "madd_muttasil",
  "madd_munfasil",
  "iqlab",
  "ikhfa",
  "idgham_ghunnah",
  "ghunnah",
  "ikhfa_shafawi",
  "idgham_shafawi",
  "idgham",
  "qalqalah",
  "lam_jalalah",
  "sun_letter",
  "moon_letter",
  "madd_aarid",
  "tafkheem",
  "madd_natural",
  "shaddah",
];

/** Colour for the highest-priority rule on a word (used for the main glyph colour). */
export function primaryRuleColor(rules: RuleId[]): string | null {
  const id = PRIORITY.find((r) => rules.includes(r));
  return id ? RULES[id].color : null;
}
