"use client";

import { localeOf, useT } from "@/lib/i18n";
import { surahMeta } from "@/lib/quran";
import { useSettings } from "@/lib/settings";

/** Score of the last recitations, as a thin line with hoverable points. */
export default function ScoreTrend({ points }: { points: { score: number; created_at: string; surah: number }[] }) {
  const t = useT();
  const { lang } = useSettings();
  if (points.length < 2) {
    return <p className="text-sm text-ink/70">{t("Läs själv ett par gånger till så syns dina poäng här.", "Recite a couple more times and your scores will show up here.")}</p>;
  }
  const n = points.length;
  const x = (i: number) => (i / (n - 1)) * 100;
  const y = (s: number) => 100 - Math.max(0, Math.min(100, s));
  const path = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(p.score).toFixed(1)}`).join(" ");
  const first = points[0].score;
  const last = points[n - 1].score;
  const delta = last - first;
  const change = `${delta > 0 ? "+" : ""}${delta}`;
  const summary = t(
    `Poäng för de senaste ${n} gångerna. Först ${first}, senast ${last}.`,
    `Scores for the last ${n} recitations. First ${first}, latest ${last}.`,
  );

  return (
    <div>
      <div role="img" aria-label={summary} className="flex gap-2">
        <div className="relative h-28 w-8 text-xs text-ink/70">
          {[100, 50, 0].map((g) => (
            <span key={g} className="absolute right-0 -translate-y-1/2" style={{ top: `${y(g)}%` }}>
              {g}
            </span>
          ))}
        </div>
        <div className="relative mr-1 h-28 flex-1">
          {[100, 50, 0].map((g) => (
            <div key={g} className="absolute inset-x-0 border-t border-ink/10" style={{ top: `${y(g)}%` }} />
          ))}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
            <path d={path} fill="none" stroke="var(--chart-4)" strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </svg>
          {points.map((p, i) => (
            <span
              key={i}
              className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full"
              style={{ left: `${x(i)}%`, top: `${y(p.score)}%`, backgroundColor: "var(--chart-4)" }}
              title={`${surahMeta(p.surah)?.transliteration ?? "Sura " + p.surah} · ${p.score} · ${new Date(p.created_at).toLocaleDateString(localeOf(lang))}`}
            />
          ))}
        </div>
      </div>
      <p className="mt-3 text-sm text-ink/70">
        {t(`Senast ${last} av 100`, `Latest ${last} out of 100`)}
        {delta !== 0 && t(`, ${change} sedan den första här.`, `, ${change} since the first one here.`)}
      </p>
    </div>
  );
}
