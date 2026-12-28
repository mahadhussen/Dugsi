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
 *  remarks on 2244 places after that); 67, 69, 78, 79 and 80 were not touched
 *  before they were first run (7 on 3388). Madd munfasil apart: all 7 remarks on it are on
 *  one reciter (Khalid Jalil). The ear measured those at 1.6 to 2.4 counts and
 *  others of his at 5 to 13; nobody has listened to which is so. */
export const UNSEEN_RECITERS = { readers: 7, minutes: 271, places: 5632, flagged: 13, munfasil: { places: 150, flagged: 7 } } as const;

/** sobolev210/quran-recitation-errors, Hafs, only the clips its listener marked
 *  no mistake in. Who recites, and on what, the set does not say. */
export const EVERYDAY_CLIPS = { recordings: 55, unjudged: 11, places: 563, flagged: 4, munfasil: { places: 15, flagged: 1 } } as const;

const thousands = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, " ");
const { madd_munfasil, qalqalah, ikhfa, madd_natural } = STUDENTS.rules;
const falseOnes = Object.values(STUDENTS.rules).reduce((n, r) => n + r.false, 0);

/** The one sentence set used wherever Dugsi says how good this is. */
export const TAJWEED_MEASURED =
  `Measured in December 2026 by running the app's engine on recordings, outside the browser. It misses most slips: on ${STUDENTS.recordings} students' recordings of one verse, marked by an expert, ` +
  `it caught ${madd_munfasil.caught} of ${madd_munfasil.slips} rushed munfaṣil madds, ${qalqalah.caught} of ${qalqalah.slips} missing qalqalahs, ${ikhfa.caught} of ${ikhfa.slips} clear noons where ikhfāʾ belongs ` +
  `and ${madd_natural.caught} of ${madd_natural.slips} short natural madds, with ${falseOnes} remark on something that was right. ` +
  `On ${UNSEEN_RECITERS.readers} reciters it is not known to have been trained on (${UNSEEN_RECITERS.minutes} minutes) it remarked on ${UNSEEN_RECITERS.flagged} of ${thousands(UNSEEN_RECITERS.places)} places, ` +
  `and on ${UNSEEN_RECITERS.munfasil.flagged} of ${UNSEEN_RECITERS.munfasil.places} munfaṣil madds, all in one reciter's voice. ` +
  `On ${EVERYDAY_CLIPS.recordings} recordings from a public set of recitation mistakes, in clips a listener had marked no mistake in, it remarked on ${EVERYDAY_CLIPS.flagged} of ${EVERYDAY_CLIPS.places} places and on ${EVERYDAY_CLIPS.munfasil.flagged} of ${EVERYDAY_CLIPS.munfasil.places} munfaṣil madds; ${EVERYDAY_CLIPS.unjudged} of the ${EVERYDAY_CLIPS.recordings} got no verdict at all. ` +
  `Muttaṣil, lāzim, shaddah and idghām have not been measured on real slips.`;

/** Said wherever the limits are listed. The edge rule: lib/tajweed/piece.ts. */
export const TAJWEED_EDGES = "The first and last word of a verse are mostly judged only when you pause for about a second between verses.";

/** TAJWEED_MEASURED in Swedish: the same numbers and the same limits. */
export const TAJWEED_MEASURED_SV =
  `Mätt i december 2026 genom att köra appens motor på inspelningar, utanför webbläsaren. Den missar de flesta fel: på ${STUDENTS.recordings} elevers inspelningar av en vers, bedömda av en expert, ` +
  `hittade den ${madd_munfasil.caught} av ${madd_munfasil.slips} för korta munfaṣil madd, ${qalqalah.caught} av ${qalqalah.slips} uteblivna qalqalah, ${ikhfa.caught} av ${ikhfa.slips} tydliga noon där det ska vara ikhfāʾ ` +
  `och ${madd_natural.caught} av ${madd_natural.slips} för korta naturliga madd, med ${falseOnes} anmärkning på något som var rätt. ` +
  `På ${UNSEEN_RECITERS.readers} reciterare som den inte är känd för att ha tränats på (${UNSEEN_RECITERS.minutes} minuter) anmärkte den på ${UNSEEN_RECITERS.flagged} av ${thousands(UNSEEN_RECITERS.places)} ställen, ` +
  `och på ${UNSEEN_RECITERS.munfasil.flagged} av ${UNSEEN_RECITERS.munfasil.places} munfaṣil madd, alla i en och samma reciterares röst. ` +
  `På ${EVERYDAY_CLIPS.recordings} inspelningar ur en öppen samling av läsfel, i klipp där en lyssnare inte hade markerat något fel, anmärkte den på ${EVERYDAY_CLIPS.flagged} av ${EVERYDAY_CLIPS.places} ställen och på ${EVERYDAY_CLIPS.munfasil.flagged} av ${EVERYDAY_CLIPS.munfasil.places} munfaṣil madd. ${EVERYDAY_CLIPS.unjudged} av de ${EVERYDAY_CLIPS.recordings} fick inget omdöme alls. ` +
  `Muttaṣil, lāzim, shaddah och idghām har inte mätts på riktiga fel.`;

export const TAJWEED_EDGES_SV = "Första och sista ordet i en vers bedöms oftast bara när du pausar ungefär en sekund mellan verserna.";
