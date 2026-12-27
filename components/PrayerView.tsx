"use client";

import Link from "next/link";
import { prayerSlots, nextPrayer, formatTime, type PrayerKey } from "@/lib/prayer-times";
import { getMoment, type MomentId } from "@/lib/dua/moments";
import { useNow } from "@/lib/use-now";
import AdhanPlayer from "./AdhanPlayer";
import SkyHero from "./SkyHero";
import { NavIcon } from "./BottomNav";

/** What is said once each prayer is done. */
const AFTER: Record<PrayerKey, MomentId> = {
  fajr: "after-fajr",
  sunrise: "morning",
  dhuhr: "after-dhuhr",
  asr: "after-asr",
  maghrib: "after-maghrib",
  isha: "after-isha",
};

export default function PrayerView() {
  // Time-dependent, so the times are drawn once the page is on the device.
  const now = useNow();
  const slots = now ? prayerSlots(now) : [];
  const np = now ? nextPrayer(now) : null;

  return (
    <div className="space-y-5">
      <SkyHero now={now} />

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <section aria-label="Today's times" className="card min-h-[24rem] overflow-hidden">
          <ul className="divide-y-2 divide-ink/5">
            {slots.map((s) => {
              const next = !np?.tomorrow && s.key === np?.slot.key;
              return (
                <li key={s.key} className={`flex items-center gap-3 px-4 py-3 sm:gap-4 sm:px-5 ${next ? "bg-emerald/10" : ""}`}>
                  <span className="w-16 shrink-0 text-2xl font-extrabold tabular-nums text-ink">{formatTime(s.time)}</span>
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block text-lg font-extrabold text-ink">
                      {s.label}
                      {next && <span className="ml-2 text-sm font-bold text-emerald-bright">Next</span>}
                    </span>
                    <span lang="ar" dir="rtl" className="block text-left font-arabic text-lg leading-normal text-ink/70">
                      {s.arabic}
                    </span>
                  </span>
                  <Link
                    href={`/dua?m=${AFTER[s.key]}`}
                    aria-label={s.isPrayer ? `Dua after ${s.label}` : getMoment("morning").title}
                    className="flex min-h-12 min-w-12 justify-center shrink-0 items-center gap-2 rounded-full px-3 text-[0.95rem] font-bold text-emerald-bright transition-colors hover:bg-emerald/10"
                  >
                    <NavIcon name="hands" className="h-6 w-6 min-[360px]:hidden sm:block" />
                    <span className="hidden min-[360px]:inline">{s.isPrayer ? "Dua after" : getMoment("morning").title}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
        <AdhanPlayer />
      </div>

      <p className="text-sm font-semibold text-ink/70">
        Times are worked out on your device with the Muslim World League method and the “one-seventh of
        the night” high-latitude rule, the same method as{" "}
        <a href="https://salatgbg.se" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-ink">
          salatgbg.se
        </a>
        . Expect a minute or so of difference.
      </p>
    </div>
  );
}
