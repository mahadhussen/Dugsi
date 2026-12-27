// What the tajweed ear was measured to do, in one place. The README and /about
// quote it (test/claims.test.ts keeps them the same); WORKLOG.md,
// "Tajweedörat", says how. Made with scripts/eval/tajweed.ts: the app's own mel,
// model file and judge, run in Node on audio files.

/** Real students, one recording each of the end of 5:109, their slips marked by
 *  an expert (QDAT). `judged`: places with the slip that got a verdict. */
export const STUDENTS = {
  recordings: 159,
  /** too far from the text to be judged at all */
  leftOut: 22,
  rules: {
    madd_munfasil: { caught: 13, judged: 15, falseAlarms: 0, right: 101 },
    qalqalah: { caught: 23, judged: 38, falseAlarms: 0, right: 99 },
    ikhfa: { caught: 18, judged: 72, falseAlarms: 0, right: 65 },
    // Held back: not shown to the reciter yet.
    ghunnah: { caught: 7, judged: 20, falseAlarms: 0, right: 117 },
  },
} as const;

/** Seven reciters on neither everyayah.com nor the list the model's teacher
 *  learned from, so not known to have been heard in training. Only the rules
 *  that are shown; madd munfasil apart, since some of them hold it for two. */
export const UNSEEN_RECITERS = { readers: 7, minutes: 294, places: 8929, flagged: 30 } as const;

const thousands = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, " ");
const { madd_munfasil, qalqalah, ikhfa } = STUDENTS.rules;

/** The one sentence set used wherever Dugsi says how good this is. */
export const TAJWEED_MEASURED =
  `Measured in December 2026 with the app's model and judge on recordings, outside the browser: on ${UNSEEN_RECITERS.readers} reciters it is not known to have been trained on ` +
  `(${UNSEEN_RECITERS.minutes} minutes) it remarked on ${UNSEEN_RECITERS.flagged} of ${thousands(UNSEEN_RECITERS.places)} places. ` +
  `On ${STUDENTS.recordings} students' recordings of one verse, their slips marked by an expert, it caught ${madd_munfasil.caught} of ${madd_munfasil.judged} rushed munfaṣil madds, ` +
  `${qalqalah.caught} of ${qalqalah.judged} missing qalqalahs and ${ikhfa.caught} of ${ikhfa.judged} clear noons where ikhfāʾ belongs, and remarked on none that were right. ` +
  `The other rules have not been measured on real slips.`;
