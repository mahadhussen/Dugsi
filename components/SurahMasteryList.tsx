"use client";

import { useState } from "react";
import Link from "next/link";
import { localeOf, tFor, useT, type AppLang } from "@/lib/i18n";
import { MEMORISED_THRESHOLD, type SurahStat } from "@/lib/supabase/progress";
import { surahMeta } from "@/lib/quran";
import { useSettings } from "@/lib/settings";
import { Icon } from "./Icon";
import SurahMistakes from "./SurahMistakes";

/** Per surah: best score, verses learnt, and the words missed in it. */
export default function SurahMasteryList({ bySurah, limit = 8 }: { bySurah: SurahStat[]; limit?: number }) {
  const t = useT();
  const [showAll, setShowAll] = useState(false);
  const [openSurah, setOpenSurah] = useState<number | null>(null);
  const surahs = showAll ? bySurah : bySurah.slice(0, limit);
  if (bySurah.length === 0) return null;
  return (
    <div>
      <ul className="rows items-start">
        {surahs.map((s) => (
          <SurahMastery
            key={s.surah}
            stat={s}
            open={openSurah === s.surah}
            onToggle={() => setOpenSurah((cur) => (cur === s.surah ? null : s.surah))}
          />
        ))}
      </ul>
      {bySurah.length > limit && (
        <button type="button" onClick={() => setShowAll((v) => !v)} aria-expanded={showAll} className="btn-quiet mt-4">
          {showAll ? t("Visa färre", "Show less") : t(`Visa alla ${bySurah.length}`, `Show all ${bySurah.length}`)}
        </button>
      )}
    </div>
  );
}

function SurahMastery({ stat, open, onToggle }: { stat: SurahStat; open: boolean; onToggle: () => void }) {
  const t = useT();
  const { lang } = useSettings();
  const meta = surahMeta(stat.surah);
  const name = meta?.transliteration ?? `Sura ${stat.surah}`;
  const memorised = stat.bestScore >= MEMORISED_THRESHOLD;
  const reviewable = stat.mistakes.length > 0;
  const words = stat.mistakes.length;
  return (
    <li className={`border-b border-ink/10 ${open ? "[grid-column:1/-1]" : ""}`}>
      <button type="button" onClick={onToggle} disabled={!reviewable} className={`flex min-h-16 w-full items-center gap-3 py-3 text-left ${reviewable ? "press" : ""}`} aria-expanded={reviewable ? open : undefined}>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 text-[19px] leading-snug text-ink">
            {name}
            {memorised && (
              <span className="text-emerald-bright" title={t("Inlärd", "Memorised")}>
                <Icon name="check" className="h-5 w-5" />
                <span className="sr-only">{t("Inlärd", "Memorised")}</span>
              </span>
            )}
          </span>
          <span className="block text-sm text-ink/70">
            {t("Bäst", "Best")} {stat.bestScore} · {formatWhen(stat.lastPracticed, lang)}
            {meta && meta.ayahCount > 10 && stat.memorisedVerses > 0 &&
              ` · ${stat.memorisedVerses} ${t("av", "of")} ${meta.ayahCount} ${t("verser inlärda", "verses learnt")}`}
            {reviewable && ` · ${words} ${t("ord att öva på", words === 1 ? "word to review" : "words to review")}`}
          </span>
          <span className="mt-2 block h-1 overflow-hidden rounded-full bg-ink/10">
            <span className="block h-full rounded-full" style={{ width: `${Math.max(4, Math.min(100, stat.bestScore))}%`, backgroundColor: barColor(stat.bestScore) }} />
          </span>
        </span>
        {reviewable && <Icon name="down" className={`h-6 w-6 text-ink/70 transition-transform ${open ? "rotate-180" : ""}`} />}
      </button>
      {open && reviewable && (
        <div className="pb-4">
          <SurahMistakes surahNumber={stat.surah} stored={stat.mistakes} />
          <Link href={`/quran?surah=${stat.surah}`} className="btn-primary mt-4">
            {t("Öva på", "Practise")} {name}
          </Link>
        </div>
      )}
    </li>
  );
}

export function barColor(score: number): string {
  if (score >= MEMORISED_THRESHOLD) return "var(--chart-4)";
  if (score >= 70) return "var(--chart-3)";
  return "var(--chart-2)";
}

export function formatWhen(iso: string, lang: AppLang = "en"): string {
  const t = tFor(lang);
  const then = new Date(iso);
  const diffDays = Math.floor((Date.now() - then.getTime()) / 86_400_000);
  if (diffDays <= 0) return t("i dag", "today");
  if (diffDays === 1) return t("i går", "yesterday");
  if (diffDays < 7) return t(`för ${diffDays} dagar sedan`, `${diffDays} days ago`);
  return then.toLocaleDateString(localeOf(lang));
}
