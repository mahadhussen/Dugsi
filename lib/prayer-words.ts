// The prayer times in words, in the language of the app.

import type { AppLang } from "./i18n";
import { localeOf, tFor } from "./i18n";
import { GOTHENBURG, nextPrayer, type PrayerSlot } from "./prayer-times";

export const prayerName = (s: Pick<PrayerSlot, "key" | "label">, lang: AppLang): string => (s.key === "sunrise" ? tFor(lang)("Soluppgång", "Sunrise") : s.label);

/** "1 tim 5 min", rounded up, so it says 1 min until the moment has come. */
export function untilText(ms: number, lang: AppLang): string {
  const all = Math.max(1, Math.ceil(ms / 60_000));
  const h = Math.floor(all / 60);
  const m = all % 60;
  return [h ? `${h} ${tFor(lang)("tim", "h")}` : "", m || !h ? `${m} min` : ""].filter(Boolean).join(" ");
}

/** "Måndag 28 december", as the day is in Gothenburg. */
export function dayText(d: Date, lang: AppLang): string {
  const s = new Intl.DateTimeFormat(localeOf(lang), { weekday: "long", day: "numeric", month: "long", timeZone: GOTHENBURG.tz }).format(d);
  return s[0].toUpperCase() + s.slice(1);
}

export interface NextInWords {
  key: PrayerSlot["key"];
  name: string;
  time: Date;
  until: string;
  tomorrow: boolean;
}
export function nextInWords(now: Date, lang: AppLang): NextInWords {
  const n = nextPrayer(now);
  return { key: n.slot.key, name: prayerName(n.slot, lang), time: n.slot.time, until: untilText(n.msUntil, lang), tomorrow: n.tomorrow };
}
