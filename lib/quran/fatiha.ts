// Surah Al-Fatiha (1) — verified Uthmani text, word by word, with transliteration
// and translation. Its tajweed rules come from the same table as every other
// surah (./rules/1.json). Only tafkheem, which the table does not carry, is
// marked here by hand.

import type { Ayah, RuleId, Surah, Word } from "./types";
import { rulesFor, type RuleTable } from "../tajweed/table";
import table from "./rules/1.json";

// Re-export the shared types so existing imports from this module keep working.
export type { Ayah, RuleId, Surah, Word };
export { flattenWords } from "./types";

/** A word as written here: `heavy` marks tafkheem. */
type Tagged = Pick<Word, "uthmani" | "translit"> & { heavy?: boolean };

const text: Omit<Surah, "ayat"> & { ayat: (Omit<Ayah, "words"> & { words: Tagged[] })[] } = {
  number: 1,
  name: "Al-Fatiha",
  nameArabic: "ٱلْفَاتِحَة",
  bismillah: false, // the bismillah IS the first ayah of Al-Fatiha
  ayat: [
    {
      number: 1,
      translit: "Bismi llāhi r-raḥmāni r-raḥīm",
      translation: "In the name of Allah, the Entirely Merciful, the Especially Merciful.",
      words: [
        { uthmani: "بِسْمِ", translit: "bismi" },
        { uthmani: "ٱللَّهِ", translit: "llāhi" },
        { uthmani: "ٱلرَّحْمَٰنِ", translit: "r-raḥmāni" },
        { uthmani: "ٱلرَّحِيمِ", translit: "r-raḥīm" },
      ],
    },
    {
      number: 2,
      translit: "Al-ḥamdu lillāhi rabbi l-ʿālamīn",
      translation: "[All] praise is [due] to Allah, Lord of the worlds -",
      words: [
        { uthmani: "ٱلْحَمْدُ", translit: "al-ḥamdu" },
        { uthmani: "لِلَّهِ", translit: "lillāhi" },
        { uthmani: "رَبِّ", translit: "rabbi" },
        { uthmani: "ٱلْعَٰلَمِينَ", translit: "l-ʿālamīn" },
      ],
    },
    {
      number: 3,
      translit: "Ar-raḥmāni r-raḥīm",
      translation: "The Entirely Merciful, the Especially Merciful,",
      words: [
        { uthmani: "ٱلرَّحْمَٰنِ", translit: "r-raḥmāni" },
        { uthmani: "ٱلرَّحِيمِ", translit: "r-raḥīm" },
      ],
    },
    {
      number: 4,
      translit: "Māliki yawmi d-dīn",
      translation: "Sovereign of the Day of Recompense.",
      words: [
        { uthmani: "مَٰلِكِ", translit: "māliki" },
        { uthmani: "يَوْمِ", translit: "yawmi" },
        { uthmani: "ٱلدِّينِ", translit: "d-dīn" },
      ],
    },
    {
      number: 5,
      translit: "Iyyāka naʿbudu wa-iyyāka nastaʿīn",
      translation: "It is You we worship and You we ask for help.",
      words: [
        { uthmani: "إِيَّاكَ", translit: "iyyāka" },
        { uthmani: "نَعْبُدُ", translit: "naʿbudu" },
        { uthmani: "وَإِيَّاكَ", translit: "wa-iyyāka" },
        { uthmani: "نَسْتَعِينُ", translit: "nastaʿīn" },
      ],
    },
    {
      number: 6,
      translit: "Ihdinā ṣ-ṣirāṭa l-mustaqīm",
      translation: "Guide us to the straight path -",
      words: [
        { uthmani: "ٱهْدِنَا", translit: "ihdinā" },
        { uthmani: "ٱلصِّرَٰطَ", translit: "ṣ-ṣirāṭa", heavy: true },
        { uthmani: "ٱلْمُسْتَقِيمَ", translit: "l-mustaqīm" },
      ],
    },
    {
      number: 7,
      translit: "Ṣirāṭa lladhīna anʿamta ʿalayhim ghayri l-maghḍūbi ʿalayhim wa-lā ḍ-ḍāllīn",
      translation: "The path of those upon whom You have bestowed favor, not of those who have evoked [Your] anger or of those who are astray.",
      words: [
        { uthmani: "صِرَٰطَ", translit: "ṣirāṭa", heavy: true },
        { uthmani: "ٱلَّذِينَ", translit: "lladhīna" },
        { uthmani: "أَنْعَمْتَ", translit: "anʿamta" },
        { uthmani: "عَلَيْهِمْ", translit: "ʿalayhim" },
        { uthmani: "غَيْرِ", translit: "ghayri" },
        { uthmani: "ٱلْمَغْضُوبِ", translit: "l-maghḍūbi", heavy: true },
        { uthmani: "عَلَيْهِمْ", translit: "ʿalayhim" },
        { uthmani: "وَلَا", translit: "wa-lā" },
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
      words: a.words.map(({ heavy, ...w }, i): Word => {
        const rules = rulesFor(listed.get(i + 1) ?? [], w.uthmani, { natural: true });
        if (heavy) rules.push("tafkheem");
        return { ...w, rules };
      }),
    };
  }),
};
