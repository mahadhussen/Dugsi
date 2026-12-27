// What the tajweed ear was measured to do, in one place. The README and /about
// quote it (test/claims.test.ts keeps them the same); WORKLOG.md,
// "Tajweedörat", says how. Made with scripts/eval/tajweed-app.ts: audio in at
// the microphone and the app's whole engine after it, in Node.

/** Students of the QDAT bench, one recording each of the end of 5:109, their
 *  slips marked by an expert (scripts/eval/tajweed-students.ts). `slips`: every
 *  one the expert heard, also where the ear gave no verdict. `false`: remarks
 *  on places the expert called right. The bench is named among the model's own
 *  data, so these may be a little too good. */
export const STUDENTS = {
  recordings: 159,
  /** Recordings where nothing at all was judged. */
  unjudged: 20,
  rules: {
    madd_munfasil: { slips: 39, caught: 12, false: 0 },
    qalqalah: { slips: 58, caught: 15, false: 0 },
    ikhfa: { slips: 94, caught: 12, false: 0 },
    madd_natural: { slips: 11, caught: 4, false: 1 },
  },
} as const;

/** Seven reciters on neither everyayah.com nor the list the model's teacher
 *  learned from, so not known to have been heard in training: 27 surahs each,
 *  whole. On 22 short ones the last mistakes were found and corrected (6
 *  remarks on 2310 places after that); 67, 69, 78, 79 and 80 were not touched
 *  before the run (8 on 3494). Madd munfasil apart: one of the seven holds it
 *  for two counts, which is a known reading, and has all 7 remarks on it. */
export const UNSEEN_RECITERS = { readers: 7, minutes: 271, places: 5804, flagged: 14, munfasil: { places: 152, flagged: 7 } } as const;

const thousands = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, " ");
const { madd_munfasil, qalqalah, ikhfa, madd_natural } = STUDENTS.rules;
const falseOnes = Object.values(STUDENTS.rules).reduce((n, r) => n + r.false, 0);

/** The one sentence set used wherever Dugsi says how good this is. */
export const TAJWEED_MEASURED =
  `Measured in December 2026 by running the app's engine on recordings, outside the browser. It misses most slips: on ${STUDENTS.recordings} students' recordings of one verse, marked by an expert, ` +
  `it caught ${madd_munfasil.caught} of ${madd_munfasil.slips} rushed munfaṣil madds, ${qalqalah.caught} of ${qalqalah.slips} missing qalqalahs, ${ikhfa.caught} of ${ikhfa.slips} clear noons where ikhfāʾ belongs ` +
  `and ${madd_natural.caught} of ${madd_natural.slips} short natural madds, with ${falseOnes} remark on something that was right. ` +
  `On ${UNSEEN_RECITERS.readers} reciters it is not known to have been trained on (${UNSEEN_RECITERS.minutes} minutes) it remarked on ${UNSEEN_RECITERS.flagged} of ${thousands(UNSEEN_RECITERS.places)} places, ` +
  `and on ${UNSEEN_RECITERS.munfasil.flagged} of ${UNSEEN_RECITERS.munfasil.places} munfaṣil madds, all by one of them, who holds these for two counts. ` +
  `Muttaṣil, lāzim, shaddah and idghām have not been measured on real slips.`;
