// Which verse the reader is at, from what is on the screen. The top bar, the
// saved place and the microphone all go by this one answer.

/** One printed line, or one verse where the text is not laid out as pages. */
export interface Row {
  /** Printed page, or undefined outside the page view. */
  page?: string;
  /** The first verse on the row. */
  verse: number;
  /** Verses that begin on the row (none, one or several). */
  begins: number[];
  top: number;
  bottom: number;
}

export interface Screen {
  /** Lower edge of the sticky bar. */
  top: number;
  height: number;
}

/**
 * The first verse that begins in the upper part of the screen, else the one
 * that fills it. The verse the reader was at stays while it is there, and of two
 * pages side by side the one being read counts while it is there. A row out of
 * sight never counts: null when no row is on the screen at all.
 */
export function verseAt(rows: Row[], screen: Screen, here?: { verse: number; page: string }): number | null {
  const low = screen.height * 0.45;
  const seen = rows.filter((r) => r.bottom >= screen.top + 12 && r.top < screen.height);
  const upper = seen.filter((r) => r.top <= low);
  if (upper.length === 0) return seen[0]?.verse ?? null;
  const whole = (r: Row) => r.top >= screen.top - 14; // more of the line showing than hidden
  if (here && upper.some((r) => whole(r) && r.begins.includes(here.verse))) return here.verse;
  const same = here ? upper.filter((r) => r.page === here.page) : [];
  const from = same.length > 0 ? same : upper;
  const begun = from.find((r) => whole(r) && r.begins.length > 0);
  if (begun) return begun.begins[0];
  // Mid-verse. A line half under the bar may end one verse and open the next:
  // the one it opens is what follows on the screen.
  const row = from[0];
  return row.begins.at(-1) ?? row.verse;
}
