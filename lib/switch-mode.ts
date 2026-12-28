// Between listening and reciting without losing the place.

import { pageOf } from "./quran/layout";
import { seek, setReciter } from "./listen-engine";
import { getReaderPosition, placeIn, rememberPlace } from "./reader-store";
import { stopVerse } from "./verse-player";
import { getReading, setReading, type Mode } from "./reading-store";

/**
 * Switch, and open at the verse the top bar names. `fromHere`: pressed where the
 * reader is, so a passage being practised is let go once they have left it.
 */
export function switchMode(mode: Mode, fromHere = false): void {
  const { mode: now, surah, range } = getReading();
  if (mode === now) return;
  const here = getReaderPosition();
  const known = here.surah === surah;
  // A surah merely opened is not yet a place.
  if (known && (here.verse > 1 || placeIn(surah))) rememberPlace(surah, here.verse, pageOf(surah, here.verse));
  const left = fromHere && known && range && (here.verse < range.from || here.verse > range.to);
  setReading({ mode, verse: undefined, ...(left ? { range: null } : {}) });
}

/**
 * Hear the Sheikh from where the reader is. Called straight from the tap: an
 * iPhone only starts sound from one.
 */
export function listenHere(reciterId: string): void {
  const { surah } = getReading();
  const here = getReaderPosition();
  stopVerse();
  setReciter(reciterId);
  seek({ surah, verse: here.surah === surah ? here.verse : 1 }, true);
  switchMode("listen", true);
}
