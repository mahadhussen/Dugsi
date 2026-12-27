// When a rule counts as broken. One place for every limit.
//
// Two things must both hold: the written-out mistake explains the sound much
// better than the right reading (`margin`, in nats), and the sound was shorter
// than `counts`, measured in the reciter's own counts (harakat). Set from 15
// master reciters, 13.7 hours, so that a master is almost never flagged; how
// they were measured is in WORKLOG.md, "Tajweedörat".

/** The rules that are judged from the sound. */
export type SoundRule =
  | "madd_natural"
  | "madd_munfasil"
  | "madd_muttasil"
  | "madd_lazim"
  | "ghunnah"
  | "idgham_ghunnah"
  | "ikhfa"
  | "iqlab"
  | "ikhfa_shafawi"
  | "qalqalah"
  | "shaddah"
  | "idgham";

export interface Limit {
  /** How much better the mistake must explain the sound. */
  margin: number;
  /** Only when held shorter than this many counts; null: length says nothing. */
  counts: number | null;
}

export const LIMITS: Record<SoundRule, Limit> = {
  madd_natural: { margin: 8, counts: 1.5 },
  madd_munfasil: { margin: 5, counts: 3.5 },
  madd_muttasil: { margin: 5, counts: 4 },
  madd_lazim: { margin: 5, counts: 7 },
  ghunnah: { margin: 5, counts: 2.2 },
  idgham_ghunnah: { margin: 5, counts: 2.1 },
  ikhfa: { margin: 5, counts: 2.3 },
  iqlab: { margin: 5, counts: 2.2 },
  ikhfa_shafawi: { margin: 5, counts: 2.2 },
  qalqalah: { margin: 8, counts: null },
  shaddah: { margin: 8, counts: 0.9 },
  idgham: { margin: 5, counts: 1 },
};

/** Another short vowel must explain the sound this much better. */
export const VOWEL_MARGIN = 8;

/** Judged but not shown until a teacher has listened to the flagged places.
 *  Ghunnah was flagged at 22 of 79 places a listener had passed; the hidden
 *  meem (iqlab, ikhfa shafawi) has too few real places behind it. */
export const HELD_BACK: ReadonlySet<SoundRule> = new Set(["ghunnah", "idgham_ghunnah", "iqlab", "ikhfa_shafawi"]);

/** Nothing is said about a piece the model heard more differently than this. */
export const MAX_DIFFERENCE = 0.2;
