import type { RuleId, Word } from "@/lib/quran/types";

export interface RuleMeta {
  id: RuleId;
  label: string;
  /** Class that colours the Arabic letters. */
  color: string;
  /** The same colour for the legend swatch and label. */
  swatch: string;
  description: string;
  /** The same two texts in Swedish. */
  sv: { label: string; description: string };
}

// The colours live in app/globals.css (one set for light, one for dark), so
// their contrast can be checked from one place (scripts/tajweed-contrast.ts).
const rule = (id: RuleId, label: string, description: string, svLabel: string, svDescription: string): RuleMeta => {
  const name = `tj-${id.replace(/_/g, "-")}`;
  return { id, label, color: name, swatch: `rgb(var(--${name}))`, description, sv: { label: svLabel, description: svDescription } };
};

// Colours loosely follow colour-coded tajweed Mushafs: madd red to orange
// by length, the nasal family green, qalqalah blue, silent letters grey.
export const RULES: Record<RuleId, RuleMeta> = {
  madd_lazim: rule("madd_lazim", "Madd Lāzim", "Obligatory long madd held for 6 counts — as in 'aḍ-ḍāāāllīn' or 'Alif Lām Mīm'.", "Madd Lāzim", "Lång madd som alltid hålls i 6 takter, som i 'aḍ-ḍāāāllīn' eller 'Alif Lām Mīm'."),
  madd_muttasil: rule("madd_muttasil", "Madd Muttaṣil", "A long vowel before a hamza in the same word (e.g. as-samā’): 4 to 5 counts.", "Madd Muttaṣil", "En lång vokal före en hamza i samma ord (till exempel as-samā’): 4 till 5 takter."),
  madd_munfasil: rule("madd_munfasil", "Madd Munfaṣil", "A long vowel at the end of a word before a hamza that starts the next (e.g. yā ayyuhā): 4 to 5 counts; two is also a known way of reading.", "Madd Munfaṣil", "En lång vokal sist i ett ord före en hamza som börjar nästa ord (till exempel yā ayyuhā): 4 till 5 takter. Att läsa med två är också ett känt sätt."),
  madd_aarid: rule("madd_aarid", "Madd ‘Āriḍ", "A long vowel before the last letter of a word: 2, 4 or 6 counts when you stop.", "Madd ‘Āriḍ", "En lång vokal före sista bokstaven i ett ord: 2, 4 eller 6 takter när du stannar."),
  madd_natural: rule("madd_natural", "Madd (natural)", "A long vowel held for 2 counts, here where it is written as a small letter. Coloured in Al-Fatiha only.", "Madd (naturlig)", "En lång vokal som hålls i 2 takter, här när den skrivs som en liten bokstav. Färgad bara i Al-Fatiha."),
  ghunnah: rule("ghunnah", "Ghunnah", "Nasal sound (~2 counts) on a doubled noon or meem.", "Ghunnah", "Näsljud (ungefär 2 takter) på ett dubbelt noon eller meem."),
  ikhfa: rule("ikhfa", "Ikhfā’", "Noon sākin or tanwīn before one of fifteen letters: the noon is hidden, with a nasal sound.", "Ikhfā’", "Noon sākin eller tanwīn före en av femton bokstäver: noon göms, med näsljud."),
  iqlab: rule("iqlab", "Iqlāb", "Noon sākin or tanwīn before bā’ turns into a hidden meem, with a nasal sound.", "Iqlāb", "Noon sākin eller tanwīn före bā’ blir ett gömt meem, med näsljud."),
  idgham_ghunnah: rule("idgham_ghunnah", "Idghām with ghunnah", "Noon sākin or tanwīn merges into a following yā’, noon, meem or wāw, with a nasal sound.", "Idghām med ghunnah", "Noon sākin eller tanwīn smälter in i yā’, noon, meem eller wāw efteråt, med näsljud."),
  idgham: rule("idgham", "Idghām", "A letter merges into the next: noon sākin or tanwīn before lām or rā’ with no nasal sound, and some pairs of close letters (e.g. qad tabayyana).", "Idghām", "En bokstav smälter in i nästa: noon sākin eller tanwīn före lām eller rā’ utan näsljud, och vissa par av närliggande bokstäver (till exempel qad tabayyana)."),
  ikhfa_shafawi: rule("ikhfa_shafawi", "Ikhfā’ shafawī", "Meem sākin before bā’: hidden on the lips, with a nasal sound.", "Ikhfā’ shafawī", "Meem sākin före bā’: göms på läpparna, med näsljud."),
  idgham_shafawi: rule("idgham_shafawi", "Idghām shafawī", "Meem sākin merges into a following meem, with a nasal sound.", "Idghām shafawī", "Meem sākin smälter in i ett meem efteråt, med näsljud."),
  lam_jalalah: rule("lam_jalalah", "Lām of Allah", "The lām in the name 'Allah' — heavy after a fatḥa or ḍamma, light after a kasra.", "Lām i Allah", "Lām i namnet 'Allah': tungt efter fatḥa eller ḍamma, lätt efter kasra."),
  sun_letter: rule("sun_letter", "Sun letter (lām shamsiyya)", "The 'al-' lām is silent; the following letter is doubled (e.g. ar-Raḥmān).", "Solbokstav (lām shamsiyya)", "Lām i 'al-' är tyst och bokstaven efter dubblas (till exempel ar-Raḥmān)."),
  moon_letter: rule("moon_letter", "Moon letter (lām qamariyya)", "The 'al-' lām is clearly pronounced (e.g. al-Ḥamd).", "Månbokstav (lām qamariyya)", "Lām i 'al-' uttalas tydligt (till exempel al-Ḥamd)."),
  qalqalah: rule("qalqalah", "Qalqalah", "A slight echo/bounce on ق\u00a0ط\u00a0ب\u00a0ج\u00a0د when they carry a sukūn or you stop on them.", "Qalqalah", "Ett litet eko eller studs på ق\u00a0ط\u00a0ب\u00a0ج\u00a0د när de har sukūn eller när du stannar på dem."),
  tafkheem: rule("tafkheem", "Tafkhīm (heavy)", "Emphatic letters (ṣ, ḍ, ṭ, ...) recited full and heavy. Marked in Al-Fatiha.", "Tafkhīm (tung)", "Tunga bokstäver (ṣ, ḍ, ṭ, ...) läses fylligt och tungt. Markerade i Al-Fatiha."),
  shaddah: rule("shaddah", "Shaddah", "A doubled consonant — pronounced with stress.", "Shaddah", "En dubbel konsonant som uttalas med tryck."),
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

/**
 * The page in three colours: only what the voice does that a reader would not
 * do by themselves. A colour for every rule paints two words in three, in so
 * many hues that the text gets harder to read, not easier; that is there for
 * who asks for it.
 */
export interface Family {
  id: "long" | "nose" | "bounce";
  rules: RuleId[];
  color: string;
  swatch: string;
  /** `key` is for the foot of the page, where there is room for a word or two. */
  sv: { label: string; key: string; description: string };
  en: { label: string; key: string; description: string };
}
const family = (id: Family["id"], rules: RuleId[], as: RuleId, sv: Family["sv"], en: Family["en"]): Family => ({ id, rules, color: RULES[as].color, swatch: RULES[as].swatch, sv, en });

export const FAMILIES: Family[] = [
  family(
    "long",
    ["madd_lazim", "madd_muttasil", "madd_munfasil"],
    "madd_muttasil",
    { label: "Röd: dra ut", key: "dra ut", description: "Håll kvar vokalen, oftast 4 till 6 takter." },
    { label: "Red: make it long", key: "long", description: "Hold the vowel, most often for 4 to 6 counts." },
  ),
  family(
    "nose",
    ["ghunnah", "ikhfa", "iqlab", "idgham_ghunnah", "ikhfa_shafawi", "idgham_shafawi"],
    "ghunnah",
    { label: "Grön: genom näsan", key: "i näsan", description: "Ljudet klingar i näsan en liten stund." },
    { label: "Green: through the nose", key: "nose", description: "The sound hums in the nose for a moment." },
  ),
  family(
    "bounce",
    ["qalqalah"],
    "qalqalah",
    { label: "Blå: studsa", key: "studsa", description: "Bokstaven får ett litet eko." },
    { label: "Blue: bounce", key: "bounce", description: "The letter gets a slight echo." },
  ),
];

const primaryRule = (rules: RuleId[]): RuleId | undefined => PRIORITY.find((r) => rules.includes(r));
const familyOf = (rules: RuleId[]): Family | undefined => FAMILIES.find((f) => f.rules.some((r) => rules.includes(r)));

/** The colour of a word when every rule has its own. */
export function primaryRuleColor(rules: RuleId[]): string | null {
  const id = primaryRule(rules);
  return id ? RULES[id].color : null;
}

/** The colour of a word on the page: one of three, or one for each rule. */
export const wordColour = (rules: RuleId[], all: boolean): string | null => (all ? primaryRuleColor(rules) : (familyOf(rules)?.color ?? null));

/** A word as it is shown on the page. */
export interface Coloured {
  text: string;
  color: string | null;
}
export interface RuleWords {
  id: RuleId;
  words: Coloured[];
}

/** Words by rule, in the order of PRIORITY, no word twice under one. */
function byRule(words: Word[], all: boolean, rulesOf: (rules: RuleId[]) => RuleId[]): RuleWords[] {
  const by = new Map<RuleId, Map<string, string | null>>();
  for (const { uthmani, rules = [] } of words)
    for (const id of rulesOf(rules)) {
      if (!by.has(id)) by.set(id, new Map());
      if (!by.get(id)!.has(uthmani)) by.get(id)!.set(uthmani, wordColour(rules, all));
    }
  return PRIORITY.filter((id) => by.has(id)).map((id) => ({ id, words: [...by.get(id)!].map(([text, color]) => ({ text, color })) }));
}

/** The colours these words have when every rule has its own; `every` also
 *  counts a word to the rules it does not have the colour of. */
export const coloursIn = (words: Word[], every = false): RuleWords[] =>
  byRule(words, true, (rules) => (every ? rules : PRIORITY.filter((r) => r === primaryRule(rules))));

/** Which of the three colours are seen on these words. */
export const familiesIn = (words: Word[]): Family["id"][] => FAMILIES.filter((f) => words.some((w) => familyOf(w.rules ?? []) === f)).map((f) => f.id);

/** Under each of the three colours, every word that is read that way, by rule:
 *  a word that is both held and hummed stands under both, in the colour it has. */
export const notesIn = (words: Word[]): { id: Family["id"]; rules: RuleWords[] }[] =>
  FAMILIES.map((f) => ({ id: f.id, rules: byRule(words, false, (rules) => rules.filter((r) => f.rules.includes(r))) })).filter((f) => f.rules.length > 0);
