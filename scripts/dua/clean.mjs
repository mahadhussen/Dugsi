// The cleaning rules for the Hisn al-Muslim source text. Pure functions: the
// words themselves are never changed, only the source's own markup around them.

/** Split "(main)(note)(note)" into its top-level bracket groups. */
export function groups(s) {
  const out = [];
  let depth = 0;
  let cur = "";
  let bare = "";
  for (const ch of s) {
    if (ch === "(") {
      if (depth === 0 && bare.trim()) out.push(bare.trim());
      if (depth === 0) bare = "";
      if (depth > 0) cur += ch;
      depth++;
    } else if (ch === ")") {
      if (depth === 0) continue;
      depth--;
      if (depth === 0) {
        out.push(cur.trim());
        cur = "";
      } else cur += ch;
    } else if (depth > 0) cur += ch;
    else bare += ch;
  }
  if ((cur + bare).trim()) out.push((cur + bare).trim());
  return out.filter((g) => g && !/^[.\s'’]+$/.test(g));
}

const COUNT_EN = /[([]*\s*(?:recite )?(?:three|four|seven|ten|\d+|one hundred|thirty-three|thirty-four)\s*times?[^)\]]*[)\]]*\.?/gi;

/** "AA" is the source's ʿayn, "/" its hamza. */
export function latin(s) {
  return s
    .replace(/AA/g, "ʿ")
    .replace(/(?<=[a-zʿ])\/(?=[a-z])/gi, "ʾ")
    .replace(/(?<=[a-z])\/(?=[\s,.]|$)/gi, "ʾ")
    .replace(/([a-zʿ])- (?=[a-zʿ])/gi, "$1-")
    .replace(/\s+/g, " ")
    .replace(/\s+([,.!])/g, "$1")
    .replace(/,(?=\S)/g, ", ")
    .trim();
}
export const sentence = (s) => s.replace(/^[\s'‘"’.]+|[\s'‘"’]+$/g, "").replace(/^(ʿ?)([a-z])/, (_, a, b) => a + b.toUpperCase());

export function english(s) {
  return s
    .replace(/\bangles\b/g, "angels")
    .replace(/\bit’s\b/g, "its")
    .replace(/Allaah/g, "Allah")
    .replace(/AA/g, "ʿ")
    .replace(/\bfor usand\b/g, "for us and")
    .replace(/([.!?])(?=[A-Z])/g, "$1 ")
    // The source's fonts drew "peace be upon him" as the letter u, and ﷺ as nothing.
    .replace(/\b(Moosa|Easa|Ibraheem) u\b/g, "$1 (peace be upon him)")
    .replace(/to Allah \(al\) has/, "to Allah. “Al” has")
    .replace(/<<\s*/g, "")
    .replace(/\bcommited\b/g, "committed")
    .replace(/([,:;])(?=[A-Za-z])/g, "$1 ")
    .replace(/\s+/g, " ")
    .trim();
}
export const uncount = (s) => s.replace(COUNT_EN, " ").replace(/\s+/g, " ").replace(/\s+([,.])/g, "$1").trim();

const AR_COUNT = /\(?\s*(?:ثلاث|ثَلاَث|سَبْع|سبع|عشر|عَشْر|أربع|مائة|مِائَة)[^()]*?(?:مر|مَر)[^()]*\)?\s*\.?\s*$/u;
export function arabic(s) {
  let t = s.replace(/ـ/g, "").replace(/\s+/g, " ").trim();
  // The source closes each invocation in (( )); keep only what is inside when
  // the whole text is one such block.
  t = t.replace(AR_COUNT, "").trim();
  t = t.replace(/^\(+\s*\.?/, "").replace(/\s*\)+\s*\.?\s*$/, "").trim();
  t = t.replace(/\(\(|\)\)/g, "").replace(/,/g, "،").replace(/[ \t]+([،.\])])/g, "$1");
  return tidyArabic(t);
}

/** Spacing and the end of the line; keeps line breaks. */
export function tidyArabic(s) {
  return s
    .replace(/صلى الله عليه وسلم/g, "ﷺ")
    .replace(/لَاَ/g, "لَا")
    .replace(/([،:])(?=[^\s\d])/gu, "$1 ")
    .replace(/[ \t]+/g, " ")
    .replace(/[ \t.،]+$/gm, "")
    .trim();
}

/**
 * Writes out the short vowel a long one already implies where the source left it
 * unmarked (أَعوذُ → أَعُوذُ, مُبارَكاً → مُبَارَكاً), and moves a sign standing on a silent
 * alif to the letter it belongs to.
 * Never changes one vowel into another; those are in corrections.mjs.
 */
export function vocalise(s) {
  const M = "\u064b-\u0652\u0670";
  const C = "[\u0621\u0623-\u0626\u0628-\u063a\u0641-\u064a]";
  const shadda = (m) => (m.includes("\u0651") ? "\u0651" : "");
  return s
    .replace(/رضي الله عنه(?![\u0621-\u0652])/gu, "رَضِيَ اللَّهُ عَنْهُ")
    // The tanwin belongs to the letter, not to the alif after it: رَبَّاً → رَبًّا
    .replace(new RegExp(`(${C})([\u064e\u0651]*)([\u0627\u0649]?)\u064b(\u0651?)`, "gu"), (_, c, m, alif, x) => `${c}\u064b${shadda(m + x)}${alif}`)
    // The same for lam-alif: لاَ → لَا, إِلاَّ → إِلَّا
    .replace(/\u0644\u0627([\u064e\u0651]+)/gu, (_, m) => `\u0644\u064e${shadda(m)}\u0627`)
    .replace(/[\u0621-\u0652\u0670]+/gu, (w) => {
      if (!new RegExp(`[${M}]`, "u").test(w)) return w; // an unvowelled word needs a person
      return w
        // "to Allah" is li + llah: للَّهِ → لِلَّهِ
        .replace(/^((?:[\u0648\u0641]\u064e)?\u0644)(?=\u0644\u064e\u0651\u0647)/u, "$1\u0650")
        // ay and aw close with a sukun: عَلَيهِ → عَلَيْهِ
        .replace(/(\u064e\u0651?[\u0648\u064a])(?=[\u0621-\u0626\u0628-\u063a\u0641-\u064a])/gu, "$1\u0652")
        .replace(new RegExp(`(?<!^[\u0648\u0641\u0628\u0643]?[\u064e\u0650]?\u0627)(?!\u0648\u0627$)(${C})(?=\u0627(?![${M}]))`, "gu"), "$1\u064e")
        .replace(new RegExp(`(?<!^[\u0648\u0641\u0628\u0643]?[\u064e\u0650]?\u0627)([\u0621\u0623-\u0626\u0628-\u063a\u0641-\u0647])(?=\u0648(?![${M}]))`, "gu"), "$1\u064f")
        .replace(new RegExp(`(?<!^[\u0648\u0641\u0628\u0643]?[\u064e\u0650]?\u0627)([\u0621\u0623-\u0626\u0628-\u063a\u0641-\u0647])(?=\u064a(?![${M}]))`, "gu"), "$1\u0650")
        // The article before a letter it does not merge with: المَلِكُ → الْمَلِكُ
        .replace(/^((?:[\u0648\u0641]\u064e)?(?:[\u0628\u0643][\u064e\u0650])?\u0627\u0644)(?=[\u0621-\u0623\u0625\u0628\u062c-\u062e\u0639\u063a\u0641-\u0643\u0645\u0647\u0648\u064a])/u, "$1\u0652");
    });
}
