// Surah Al-Fatiha (1) — verified Uthmani text, word by word, with transliteration
// and translation. Its tajweed rules come from the same table as every other
// surah (./rules/1.json). Only tafkheem, which the table does not carry, is
// marked here by hand.

import type { Ayah, RuleId, Surah, Word } from "./types";
import { rulesFor, wordMadd, type RuleTable } from "../tajweed/table";
import table from "./rules/1.json";

// Re-export the shared types so existing imports from this module keep working.
export type { Ayah, RuleId, Surah, Word };
export { flattenWords } from "./types";

/** A word as written here: `heavy` marks tafkheem; `madd` is the two-count madd
 *  used by the timing check. */
type Tagged = Pick<Word, "uthmani" | "translit" | "madd"> & { heavy?: boolean };

const text: Omit<Surah, "ayat"> & { ayat: (Omit<Ayah, "words"> & { words: Tagged[] })[] } = {
  number: 1,
  name: "Al-Fatiha",
  nameArabic: "ٱلْفَاتِحَة",
  bismillah: false, // the bismillah IS the first ayah of Al-Fatiha
  ayat: [
    {
      number: 1,
      translit: "Bismi llāhi r-raḥmāni r-raḥīm",
      translation: "In the name of Allah, the Most Gracious, the Most Merciful.",
      words: [
        { uthmani: "بِسْمِ", translit: "bismi" },
        { uthmani: "ٱللَّهِ", translit: "llāhi", madd: "natural" },
        { uthmani: "ٱلرَّحْمَٰنِ", translit: "r-raḥmāni", madd: "natural" },
        { uthmani: "ٱلرَّحِيمِ", translit: "r-raḥīm", madd: "natural" },
      ],
    },
    {
      number: 2,
      translit: "Al-ḥamdu lillāhi rabbi l-ʿālamīn",
      translation: "All praise is due to Allah, Lord of all the worlds.",
      words: [
        { uthmani: "ٱلْحَمْدُ", translit: "al-ḥamdu" },
        { uthmani: "لِلَّهِ", translit: "lillāhi", madd: "natural" },
        { uthmani: "رَبِّ", translit: "rabbi" },
        { uthmani: "ٱلْعَٰلَمِينَ", translit: "l-ʿālamīn", madd: "natural" },
      ],
    },
    {
      number: 3,
      translit: "Ar-raḥmāni r-raḥīm",
      translation: "The Most Gracious, the Most Merciful.",
      words: [
        { uthmani: "ٱلرَّحْمَٰنِ", translit: "r-raḥmāni", madd: "natural" },
        { uthmani: "ٱلرَّحِيمِ", translit: "r-raḥīm", madd: "natural" },
      ],
    },
    {
      number: 4,
      translit: "Māliki yawmi d-dīn",
      translation: "Master of the Day of Judgement.",
      words: [
        { uthmani: "مَٰلِكِ", translit: "māliki", madd: "natural" },
        { uthmani: "يَوْمِ", translit: "yawmi" },
        { uthmani: "ٱلدِّينِ", translit: "d-dīn", madd: "natural" },
      ],
    },
    {
      number: 5,
      translit: "Iyyāka naʿbudu wa-iyyāka nastaʿīn",
      translation: "You alone we worship, and You alone we ask for help.",
      words: [
        { uthmani: "إِيَّاكَ", translit: "iyyāka", madd: "natural" },
        { uthmani: "نَعْبُدُ", translit: "naʿbudu" },
        { uthmani: "وَإِيَّاكَ", translit: "wa-iyyāka", madd: "natural" },
        { uthmani: "نَسْتَعِينُ", translit: "nastaʿīn", madd: "natural" },
      ],
    },
    {
      number: 6,
      translit: "Ihdinā ṣ-ṣirāṭa l-mustaqīm",
      translation: "Guide us to the straight path.",
      words: [
        { uthmani: "ٱهْدِنَا", translit: "ihdinā", madd: "natural" },
        { uthmani: "ٱلصِّرَٰطَ", translit: "ṣ-ṣirāṭa", heavy: true, madd: "natural" },
        { uthmani: "ٱلْمُسْتَقِيمَ", translit: "l-mustaqīm", madd: "natural" },
      ],
    },
    {
      number: 7,
      translit: "Ṣirāṭa lladhīna anʿamta ʿalayhim ghayri l-maghḍūbi ʿalayhim wa-lā ḍ-ḍāllīn",
      translation:
        "The path of those You have blessed — not of those who earned Your anger, nor of those who went astray.",
      words: [
        { uthmani: "صِرَٰطَ", translit: "ṣirāṭa", heavy: true, madd: "natural" },
        { uthmani: "ٱلَّذِينَ", translit: "lladhīna", madd: "natural" },
        { uthmani: "أَنْعَمْتَ", translit: "anʿamta" },
        { uthmani: "عَلَيْهِمْ", translit: "ʿalayhim" },
        { uthmani: "غَيْرِ", translit: "ghayri" },
        { uthmani: "ٱلْمَغْضُوبِ", translit: "l-maghḍūbi", heavy: true, madd: "natural" },
        { uthmani: "عَلَيْهِمْ", translit: "ʿalayhim" },
        { uthmani: "وَلَا", translit: "wa-lā", madd: "natural" },
        { uthmani: "ٱلضَّآلِّينَ", translit: "ḍ-ḍāllīn", heavy: true },
      ],
    },
  ],
};

// madd_natural is coloured here and only here: Al-Fatiha is where it is learnt.
export const fatiha: Surah = {
  ...text,
  ayat: text.ayat.map((a, vi) => {
    const listed = new Map((table as unknown as RuleTable)[vi]);
    return {
      ...a,
      words: a.words.map(({ heavy, madd, ...w }, i): Word => {
        const rules = rulesFor(listed.get(i + 1) ?? [], w.uthmani, { natural: true });
        if (heavy) rules.push("tafkheem");
        const length = wordMadd(rules) ?? madd;
        return length ? { ...w, rules, madd: length } : { ...w, rules };
      }),
    };
  }),
};
