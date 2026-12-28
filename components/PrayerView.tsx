"use client";

import Link from "next/link";
import { useState } from "react";
import { useT } from "@/lib/i18n";
import { formatTime, prayerSlots, type PrayerKey } from "@/lib/prayer-times";
import { dayText, nextInWords, prayerName } from "@/lib/prayer-words";
import { getMoment, type MomentId } from "@/lib/dua/moments";
import { momentName } from "@/lib/dua/names";
import { duaNow } from "@/lib/dua/now";
import { useSettings } from "@/lib/settings";
import { useNow } from "@/lib/use-now";
import AdhanPlayer from "./AdhanPlayer";
import Himmel from "./Himmel";
import { Icon } from "./Icon";

const DAY = 24 * 60 * 60 * 1000;
/** What is said once each prayer is done. */
const AFTER: Record<PrayerKey, MomentId> = {
  fajr: "after-fajr",
  sunrise: "morning",
  dhuhr: "after-dhuhr",
  asr: "after-asr",
  maghrib: "after-maghrib",
  isha: "after-isha",
};

/** The prayer times under the sky of the hour, today or any other day. */
export default function PrayerView() {
  const t = useT();
  const { lang } = useSettings();
  // Drawn once the page is on the device: it is built without a clock.
  const now = useNow(5000);
  const [away, setAway] = useState(0);
  const next = now ? nextInWords(now, lang) : null;
  const shown = now ? new Date(now.getTime() + away * DAY) : null;
  const slots = prayerSlots(shown ?? undefined);
  const after = now ? getMoment(AFTER[duaNow(now).period]) : null;

  return (
    <>
      <main className="enter">
        <div className="lg:grid lg:min-h-[calc(100dvh-77px)] lg:grid-rows-[1fr_auto]">
          <Himmel now={now} className="h-[clamp(200px,31vh,380px)] lg:h-auto lg:min-h-[300px] max-lg:[@media(max-height:480px)]:h-[130px]">
            <h1 className="font-serif text-[clamp(30px,3.4vw,50px)] leading-tight">{t("Bönetider", "Prayer times")}</h1>
            <p className="mt-0.5 text-[19px] lg:text-2xl">
              {next ? `${next.name} ${next.tomorrow ? t("i morgon, om", "tomorrow, in") : t("om", "in")} ${next.until}` : " "}
            </p>
          </Himmel>
          <div>
            <div className="flex items-center justify-between gap-3.5 px-[calc(var(--gutter)-11px)] py-2.5 text-center text-[clamp(16px,4.6vw,18px)] lg:justify-start lg:text-xl">
              <button onClick={() => setAway(away - 1)} aria-label={t("Dagen före", "Day before")} className="icon-btn">
                <Icon name="back" />
              </button>
              <p aria-live="polite" className="lg:min-w-[17rem]">
                {!shown ? " " : away ? dayText(shown, lang) : `${t("I dag", "Today")}, ${lang === "en" ? dayText(shown, lang) : dayText(shown, lang).toLowerCase()}`}
              </p>
              <button onClick={() => setAway(away + 1)} aria-label={t("Dagen efter", "Day after")} className="icon-btn">
                <Icon name="chevron" />
              </button>
            </div>
            <ol className={`times px-[var(--gutter)] pb-4 lg:grid lg:grid-cols-6 lg:pb-8 ${now ? "" : "invisible"}`}>
              {slots.map((s) => {
                const isNext = !away && !next?.tomorrow && s.key === next?.key;
                const gone = !away && !!now && s.time <= now;
                return (
                  <li
                    key={s.key}
                    aria-current={isNext ? "time" : undefined}
                    className={`flex min-h-16 items-center gap-3.5 border-b border-ink/10 lg:min-h-[104px] lg:flex-col lg:items-start lg:gap-1 lg:border-b-0 lg:border-l lg:py-3 lg:pl-5 ${
                      isNext ? "font-semibold text-emerald-bright" : gone || !s.isPrayer ? "text-ink/70" : "text-ink"
                    }`}
                  >
                    <span>{prayerName(s, lang)}</span>
                    {isNext && <span className="text-sm lg:order-3">{t("Nästa", "Next")}</span>}
                    <time className="ml-auto font-normal lg:ml-0">{formatTime(s.time)}</time>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
        <div className="grid items-start gap-x-14 gap-y-6 px-[var(--gutter)] pb-10 pt-2 lg:grid-cols-2 lg:pt-6">
          <AdhanPlayer />
          <div>
            <Link href={after ? `/dua?m=${after.id}` : "/dua"} className="press flex min-h-[76px] items-center gap-4 border-b border-ink/10 py-3">
              <Icon name="hands" className="h-[26px] w-[26px] text-emerald-bright" />
              <span className="flex-1 text-[19px]">
                {after ? momentName(after, lang) : "Dua"}
                <span className="block text-sm text-ink/70">{t("Duorna för den här stunden", "The duas for this moment")}</span>
              </span>
              <Icon name="chevron" className="h-6 w-6 text-ink/70" />
            </Link>
            <p className="mt-4 text-sm text-ink/70">
              {t(
                "Tiderna gäller Göteborg. De räknas ut på din enhet med Muslim World Leagues metod och regeln om en sjundedel av natten, samma metod som ",
                "The times are for Gothenburg. They are worked out on your device with the Muslim World League method and the one-seventh of the night rule, the same method as ",
              )}
              <a href="https://salatgbg.se" target="_blank" rel="noopener noreferrer" className="-my-3 inline-block py-3 underline underline-offset-2 hover:text-ink">
                salatgbg.se
              </a>
              {t(". Det kan skilja någon minut.", ". Expect a minute or so of difference.")}
            </p>
          </div>
        </div>
      </main>
    </>
  );
}
