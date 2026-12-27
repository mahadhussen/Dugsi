// What the vowel judging was measured to do, in one place. The README and
// /about quote these numbers (test/claims.test.ts keeps them the same);
// WORKLOG.md, round 7, says how they were made. Made with
// scripts/eval/vowels.ts: the app's own engine, run in Node on audio files.

/** Reciters whose recordings the vowel model was not trained on. The corpus it
 *  learned from (rabah2026/Quran-Ayah-Corpus) keeps them apart: "validation"
 *  voices may have helped choose which version of the model was kept, "test"
 *  voices were not used at all. */
export const UNSEEN_VOICES: {
  name: string;
  split: "validation" | "test";
  minutes: number;
  /** words whose vowels were weighed against the sound */
  words: number;
  /** right words called a wrong vowel: with the vowel model, as on a computer */
  alarms: number;
  /** and without it, as on a phone */
  alarmsPhone: number;
}[] = [
  { name: "Mustafa Ismail", split: "validation", minutes: 28.8, words: 976, alarms: 0, alarmsPhone: 1 },
  { name: "Yasser Ad-Dussary", split: "validation", minutes: 20.4, words: 974, alarms: 1, alarmsPhone: 0 },
  { name: "Aziz Alili", split: "validation", minutes: 20.0, words: 999, alarms: 0, alarmsPhone: 0 },
  { name: "Karim Mansoori", split: "test", minutes: 46.1, words: 959, alarms: 1, alarmsPhone: 0 },
  { name: "Khalefa Al Tunaiji", split: "test", minutes: 21.8, words: 970, alarms: 0, alarmsPhone: 0 },
  { name: "Mahmoud Ali Al Banna", split: "test", minutes: 26.2, words: 1003, alarms: 0, alarmsPhone: 0 },
];

/** Deliberate vowel mistakes read by a synthetic voice (macOS "Majed"), shown
 *  as wrong by the app's engine: with the vowel model, without it (a phone),
 *  and what the vowel judge finds on its own. */
export const MISTAKES = { clips: 56, computer: 41, phone: 34, vowelModelAlone: 48 };

/** Not the six reciters above. Who recites in the clips, the set does not say. Nobody has listened again to hear which alarms
 *  are the model's mistakes and which are slips the reciter made. */
export const EVERYDAY = {
  /** sobolev210/quran-recitation-errors, Hafs, clips where its listener marked
   *  no mistake. Its listeners hardly ever marked vowels. */
  clips: { count: 405, words: 2430, alarms: 11, alarmsPhone: 42 },
  /** The QDAT bench: the end of 5:109, one recording each. Vowels not marked. */
  students: { count: 159, words: 1159, alarms: 3, alarmsPhone: 10 },
} as const;

const sum = (k: "minutes" | "words" | "alarms" | "alarmsPhone") => UNSEEN_VOICES.reduce((n, v) => n + v[k], 0);
const thousands = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, " ");

/** The one sentence set used wherever Dugsi says how good this is. */
export const VOWELS_MEASURED =
  `Measured in December 2026 by running the app's engine on recordings, outside the browser: on ${UNSEEN_VOICES.length} reciters the vowel model was not trained on ` +
  `(${Math.round(sum("minutes"))} minutes, ${thousands(sum("words"))} words) it called ${sum("alarms")} right word${sum("alarms") === 1 ? "" : "s"} a wrong vowel. ` +
  `Of ${MISTAKES.clips} deliberate vowel mistakes read by a synthetic voice it showed ${MISTAKES.computer} (${MISTAKES.phone} the way a phone does it). ` +
  `In ${EVERYDAY.clips.count} clips from a public set of recitation mistakes, ones in which a listener had marked no mistake, it called ${EVERYDAY.clips.alarms} of ${thousands(EVERYDAY.clips.words)} words a wrong vowel (${EVERYDAY.clips.alarmsPhone} the way a phone does it), ` +
  `and on ${EVERYDAY.students.count} students' recordings of one verse ${EVERYDAY.students.alarms} of ${thousands(EVERYDAY.students.words)}; nobody has listened again to hear which of these were slips. ` +
  `It has not been measured on children, or on a person reciting to the app in a room.`;
