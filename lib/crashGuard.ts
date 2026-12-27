// Adaptive crash protection for the on device Whisper refinement.
//
// If the tab is memory killed while Whisper analyses, no error handler runs — the
// page is simply gone. So we leave a breadcrumb in localStorage when the analysis
// starts and clear it when it ends. If the app boots and finds the breadcrumb
// still set, the previous analysis killed the page. After enough such events,
// Whisper is disabled on this device; everything else keeps working.
//
// Fairness (so we never punish an innocent close):
//   • A deliberate close or backgrounding fires pagehide/visibilitychange, where
//     we clear the breadcrumb — that is not a crash. A real memory kill fires
//     neither, so its breadcrumb survives and is counted.
//   • The crash count DECAYS: after a week with no incident it resets, and a
//     device disabled long ago is re enabled automatically.
//   • The reciter can always re enable manually.

// v2 (2026-10-25): the listening model changed (Tarteel tiny, in a worker);
// incidents counted against the old whisper-base must not switch it off.
const STAGE_KEY = "dugsi:asr2:stage";
const COUNT_KEY = "dugsi:asr2:crashCount";
const DISABLED_KEY = "dugsi:asr2:disabled";
const LAST_KEY = "dugsi:asr2:lastIncident";
const DISABLE_AFTER = 2;
/** Models being tried on this phone, heaviest first, switched on by hand:
 *  ?vowels=on (241 MB), ?tajweed=on (26 MB). */
export type Trial = "vowels" | "tajweed";
const TRIALS: Trial[] = ["vowels", "tajweed"];
const onKey = (t: Trial) => `dugsi:${t}:onPhone`;
/** Set when the page was killed while it was on: it was switched off again. */
const crashedKey = (t: Trial) => `dugsi:${t}:crashed`;
export const VOWELS_ON_PHONE_KEY = onKey("vowels");
export const VOWELS_CRASHED_KEY = crashedKey("vowels");
const DECAY_MS = 7 * 24 * 60 * 60 * 1000; // a week without incident forgives

/** A phone or tablet: where a tab is killed for memory, without warning. On a
 *  computer that does not happen, and a false alarm (a reload while the model
 *  loaded) would turn off the best listener for a week — so there the guard
 *  never switches the model off. */
export function isHandheld(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return /iP(hone|ad|od)|Android/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
}

function storage(): Storage | null {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

/** Call once at app start. Turns a leftover breadcrumb into a counted incident,
 *  and forgives old incidents so a device is never disabled forever. */
export function checkForPriorCrash(now: number = Date.now()): void {
  const ls = storage();
  if (!ls) return;
  try {
    const last = Number(ls.getItem(LAST_KEY)) || 0;
    const stale = last > 0 && now - last > DECAY_MS;

    if (!isHandheld()) {
      ls.removeItem(STAGE_KEY);
      return;
    }
    if (ls.getItem(STAGE_KEY)) {
      // The previous analysis never signalled completion → it killed the page.
      ls.removeItem(STAGE_KEY);
      // A model being tried on this phone is the likelier cause: switch the
      // heaviest off, and do not hold it against the listening model.
      const tried = TRIALS.find((t) => ls.getItem(onKey(t)) === "1");
      if (tried) {
        ls.removeItem(onKey(tried));
        ls.setItem(crashedKey(tried), String(now));
        return;
      }
      const base = stale ? 0 : Number(ls.getItem(COUNT_KEY)) || 0;
      const count = base + 1;
      ls.setItem(COUNT_KEY, String(count));
      ls.setItem(LAST_KEY, String(now));
      if (count >= DISABLE_AFTER) ls.setItem(DISABLED_KEY, "1");
      return;
    }

    // No incident this boot. If the last one was long ago, forgive everything.
    if (stale) reEnableWhisper();
  } catch {
    /* ignore */
  }
}

export function whisperDisabledByCrashes(): boolean {
  try {
    return isHandheld() && storage()?.getItem(DISABLED_KEY) === "1";
  } catch {
    return false;
  }
}

export function markWhisperRunning(): void {
  try {
    storage()?.setItem(STAGE_KEY, "1");
  } catch {
    /* ignore */
  }
}

export function markWhisperFinished(): void {
  try {
    storage()?.removeItem(STAGE_KEY);
  } catch {
    /* ignore */
  }
}

/** A deliberate leave (pagehide/tab hidden) is not a crash — drop the breadcrumb
 *  so it cannot be counted on the next boot. Safe to call any time. */
export function clearCrashBreadcrumb(): void {
  markWhisperFinished();
}

/** Manual reset: re enable the on device check and forget past incidents. */
export function reEnableWhisper(): void {
  const ls = storage();
  if (!ls) return;
  try {
    ls.removeItem(DISABLED_KEY);
    ls.removeItem(COUNT_KEY);
    ls.removeItem(STAGE_KEY);
    ls.removeItem(LAST_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * Whether a model is being tried on this phone. ?vowels=on switches it on,
 * ?vowels=off off (and forgets a crash). The address is used once and
 * then taken out of the bar: a page killed for memory is loaded again from the
 * same address, which would switch the model straight back on. For the same
 * reason "on" does nothing after a crash until the crash is forgotten.
 */
export function triedOnPhone(t: Trial): boolean {
  const ls = storage();
  if (!ls) return false;
  try {
    const url = new URL(window.location.href);
    const asked = url.searchParams.get(t);
    if (asked !== null) {
      url.searchParams.delete(t);
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    }
    if (asked === "on" && !ls.getItem(crashedKey(t))) ls.setItem(onKey(t), "1");
    if (asked === "off") {
      ls.removeItem(onKey(t));
      ls.removeItem(crashedKey(t));
    }
    return ls.getItem(onKey(t)) === "1";
  } catch {
    return false;
  }
}
export const vowelsOnPhone = () => triedOnPhone("vowels");

/** The page was killed while this model was being tried here. */
export function crashedOnPhone(t: Trial): boolean {
  return !!storage()?.getItem(crashedKey(t));
}

/** The reciter wants to try a model on this phone again after a crash. */
export function retryOnPhone(t: Trial): void {
  try {
    storage()?.removeItem(crashedKey(t));
    storage()?.setItem(onKey(t), "1");
  } catch {
    /* ignore */
  }
}
export const retryVowelsOnPhone = () => retryOnPhone("vowels");
