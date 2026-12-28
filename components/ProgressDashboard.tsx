"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/supabase/AuthProvider";
import { loadStats, type Stats } from "@/lib/supabase/progress";
import { localeOf, useT } from "@/lib/i18n";
import { useSettings } from "@/lib/settings";
import { useBookmarks, toggleBookmark } from "@/lib/bookmarks";
import { surahMeta } from "@/lib/quran";
import StreakCalendar from "./charts/StreakCalendar";
import ScoreTrend from "./charts/ScoreTrend";
import WeekBars from "./charts/WeekBars";
import GoalsPanel from "./GoalsPanel";
import MistakesPanel from "./MistakesPanel";
import RecordingsPanel from "./RecordingsPanel";
import SurahMasteryList from "./SurahMasteryList";
import PageHeader from "./PageHeader";

/** Your progress: one sentence first, then charts and plain lists. */
export default function ProgressDashboard() {
  const t = useT();
  const { user } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);

  const refresh = useCallback(() => {
    void loadStats(user?.id ?? null).then(setStats);
  }, [user]);
  useEffect(() => {
    refresh();
    window.addEventListener("dugsi:session", refresh);
    return () => window.removeEventListener("dugsi:session", refresh);
  }, [refresh]);

  return (
    <>
      <PageHeader title={t("Framsteg", "Progress")} back={{ href: "/settings/", label: t("Tillbaka", "Back") }} />
      <main className="page enter pb-10 pt-4">
        {!stats ? <p className="py-10 text-[18px] text-ink/70">{t("Hämtar…", "Loading…")}</p> : <Content stats={stats} />}
        <p className="mt-10 text-sm text-ink/70">
          {user
            ? t("Sparas på ditt konto och följer med till dina andra enheter.", "Saved to your account and synced to your other devices.")
            : t("Sparas på den här enheten.", "Saved on this device.")}
        </p>
      </main>
    </>
  );
}

function Content({ stats }: { stats: Stats }) {
  const t = useT();
  const { lang, dailyMinutes } = useSettings();
  const { user } = useAuth();
  const bookmarks = useBookmarks();
  const empty = stats.totalSessions === 0;
  const today = Math.round(stats.todaySeconds / 60);
  const week = Math.round(stats.weekSeconds / 60);
  const min = (n: number) => t(`${n} ${n === 1 ? "minut" : "minuter"}`, `${n} ${n === 1 ? "minute" : "minutes"}`);
  const number = (n: number) => n.toLocaleString(localeOf(lang));
  const totals: [string, number][] = [
    [t("Gånger du läst själv", "Recitations"), stats.totalSessions],
    [t("Minuter", "Minutes"), Math.round(stats.totalSeconds / 60)],
    [t("Lästa verser", "Verses recited"), stats.totalVerses],
    [t("Poäng i snitt", "Average score"), stats.averageScore],
    [t("Inlärda suror", "Surahs memorised"), stats.memorisedCount],
    [t("Rätta ord", "Correct words"), stats.totals.correct],
    [t("Fel ord", "Wrong words"), stats.totals.wrong],
    [t("Överhoppade ord", "Skipped words"), stats.totals.missing],
    [t("Tillagda ord", "Added words"), stats.totals.extra],
    [t("Visade dolda ord", "Peeks"), stats.totals.peeks],
  ];

  return (
    <div className="space-y-10">
      {empty ? (
        <div>
          <p className="font-serif text-[1.65rem] leading-tight text-ink lg:text-[2rem]">
            {t("Här syns dina framsteg när du har läst själv en gång", "Your progress shows up here once you have recited")}
          </p>
          <Link href="/surahs/" className="btn-primary mt-5">
            {t("Läs själv", "Recite")}
          </Link>
        </div>
      ) : (
        <div>
          <p className="font-serif text-[1.65rem] leading-tight text-ink lg:text-[2rem]">
            {today === 0
              ? t(`Du har inte läst något i dag än. Målet är ${min(dailyMinutes)}.`, `You have not recited today yet. The goal is ${min(dailyMinutes)}.`)
              : t(`Du har läst ${min(today)} i dag. Målet är ${min(dailyMinutes)}.`, `You have recited ${min(today)} today. The goal is ${min(dailyMinutes)}.`)}
          </p>
          <p className="mt-2 text-[18px] text-ink/70">
            {t(
              `De senaste 7 dagarna: ${min(week)} och ${stats.weekVerses} ${stats.weekVerses === 1 ? "vers" : "verser"}.`,
              `In the last 7 days: ${min(week)} and ${stats.weekVerses} ${stats.weekVerses === 1 ? "verse" : "verses"}.`,
            )}
          </p>
          <Link href="/surahs/" className="btn-primary mt-5">
            {t("Läs själv", "Recite")}
          </Link>
        </div>
      )}

      {!empty && (
        <div className="grid items-start gap-x-14 gap-y-10 lg:grid-cols-2 2xl:grid-cols-3">
          <Section title={t("Minuter per dag", "Minutes per day")}>
            <WeekBars days={stats.days} goalMinutes={dailyMinutes} />
          </Section>
          <Section title={t("Poäng", "Score")}>
            <ScoreTrend points={stats.trend} />
          </Section>
          <Section title={t("De senaste 16 veckorna", "The last 16 weeks")}>
            <StreakCalendar days={stats.days} />
          </Section>
        </div>
      )}

      {stats.bySurah.length > 0 && (
        <Section title={t("Suror", "Surahs")}>
          <SurahMasteryList bySurah={stats.bySurah} />
        </Section>
      )}

      {!empty && (
        <Section id="mistakes" title={t("Öva på", "To practise")}>
          <MistakesPanel words={stats.wordMistakes} />
        </Section>
      )}

      <Section id="recordings" title={t("Inspelningar", "Recordings")}>
        <RecordingsPanel />
      </Section>

      {bookmarks.length > 0 && (
        <Section title={t("Sparade verser", "Saved verses")}>
          <ul className="rows">
            {bookmarks.map((b) => {
              const meta = surahMeta(b.surah);
              const name = `${meta?.transliteration ?? `Sura ${b.surah}`}, ${t("vers", "verse")} ${b.verse}`;
              return (
                <li key={`${b.surah}:${b.verse}`} className="flex min-h-16 items-center justify-between gap-3 border-b border-ink/10 py-2">
                  <Link href={`/quran?surah=${b.surah}&verse=${b.verse}`} className="press flex min-h-12 min-w-0 flex-1 items-center gap-3 text-[18px] text-ink">
                    <span className="truncate">{name}</span>
                    <span className="ayah text-xl text-emerald-bright" dir="rtl">
                      {meta?.nameArabic}
                    </span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => toggleBookmark(b.surah, b.verse, user?.id ?? null)}
                    className="press min-h-12 shrink-0 rounded-xl px-3 text-sm text-bad"
                    aria-label={`${t("Ta bort", "Remove")} ${name}`}
                  >
                    {t("Ta bort", "Remove")}
                  </button>
                </li>
              );
            })}
          </ul>
        </Section>
      )}

      <Section id="goals" title={t("Mål", "Goals")}>
        <GoalsPanel stats={stats} />
      </Section>

      {!empty && (
        <Section title={t("Sedan du började", "Since you started")}>
          <dl className="rows">
            {totals.map(([label, value]) => (
              <div key={label} className="flex min-h-16 items-center justify-between gap-3 border-b border-ink/10 py-2 text-[18px]">
                <dt className="text-ink/70">{label}</dt>
                <dd className="text-ink">{number(value)}</dd>
              </div>
            ))}
          </dl>
        </Section>
      )}
    </div>
  );
}

function Section({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="min-w-0 scroll-mt-24">
      <h2 className="mb-3 font-serif text-[1.65rem] leading-tight lg:text-[2rem]">{title}</h2>
      {children}
    </section>
  );
}
