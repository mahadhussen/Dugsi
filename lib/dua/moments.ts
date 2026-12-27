// The moments of the day and which supplications belong to each, following
// Hisn al-Muslim's own words ("when he rises in the morning", "after the Fajr
// prayer"). Light on purpose: the front page needs this without the 200 KB of
// text.

export type MomentId =
  | "waking"
  | "morning"
  | "after-fajr"
  | "after-dhuhr"
  | "after-asr"
  | "evening"
  | "after-maghrib"
  | "after-isha"
  | "sleep";

export interface DuaMoment {
  id: MomentId;
  title: string;
  when: string;
  ids: number[];
  /** The evening wording is used where a dua has one. */
  evening?: boolean;
  /** Counts that differ from the dua's usual one. */
  reps?: Record<number, number>;
}

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

/** Said after every prayer. 70 is the three quls. */
const AFTER_PRAYER = range(66, 71);
/** After Fajr and Maghrib the three quls are said three times, and 72 is added. */
const THREE_TIMES = { 70: 3 };

export const MOMENTS: DuaMoment[] = [
  { id: "waking", title: "When you wake up", when: "On waking", ids: range(1, 4) },
  { id: "after-fajr", title: "After Fajr", when: "After the Fajr prayer", ids: [...AFTER_PRAYER, 72, 73], reps: THREE_TIMES },
  // 97 is said "when evening comes"; 93 to 95 "when morning comes".
  { id: "morning", title: "Morning adhkar", when: "From Fajr, best before sunrise", ids: [...range(75, 96), 98] },
  { id: "after-dhuhr", title: "After Dhuhr", when: "After the Dhuhr prayer", ids: AFTER_PRAYER },
  { id: "after-asr", title: "After Asr", when: "After the Asr prayer", ids: AFTER_PRAYER },
  { id: "evening", title: "Evening adhkar", when: "From Asr, best before sunset", ids: [...range(75, 92), 96, 97, 98], evening: true },
  { id: "after-maghrib", title: "After Maghrib", when: "After the Maghrib prayer", ids: [...AFTER_PRAYER, 72], reps: THREE_TIMES },
  { id: "after-isha", title: "After Isha", when: "After the Isha prayer", ids: AFTER_PRAYER },
  { id: "sleep", title: "Before you sleep", when: "In bed", ids: range(99, 111) },
];

const byId = new Map(MOMENTS.map((m) => [m.id, m]));
export const getMoment = (id: MomentId): DuaMoment => byId.get(id)!;
export const isMomentId = (s: string | null | undefined): s is MomentId => !!s && byId.has(s as MomentId);
