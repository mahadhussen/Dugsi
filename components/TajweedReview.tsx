"use client";

import { useT } from "@/lib/i18n";
import { useSettings } from "@/lib/settings";
import { remarkText, soundRuleLabel } from "@/lib/tajweed/remark";
import type { SoundRule } from "@/lib/tajweed/limits";
import type { TimeRange } from "@/lib/review";
import { HearChips } from "./MistakeReview";

export interface TajweedNote {
  refIndex: number;
  uthmani: string;
  verse: number;
  indexInAyah?: number;
  rule: SoundRule;
  counts: number | null;
  /** Where in the recording the word was said. */
  time?: TimeRange;
}

const SHOWN = 12;

/** What the tajweed ear found: beside the score, never part of it. */
export default function TajweedReview({ line, notes, surahNumber, recordingUrl }: { line: string; notes: TajweedNote[]; surahNumber: number; recordingUrl?: string }) {
  const t = useT();
  const { lang } = useSettings();
  const more = notes.length - SHOWN;
  return (
    <section className="mt-5 border-t border-ink/10 pt-4" aria-labelledby="tajweed-heading">
      <h3 id="tajweed-heading" className="text-[19px] text-ink">
        {t("Tajwid", "Tajweed")}
      </h3>
      <p className="mt-1 text-sm text-ink/70">{line}</p>
      {notes.length > 0 && (
        <>
          <ul className="rows">
            {notes.slice(0, SHOWN).map((n) => (
              <li key={`${n.refIndex}-${n.rule}`} className="flex flex-col gap-2 border-b border-ink/10 py-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[18px] text-ink">{soundRuleLabel(n.rule, lang)}</p>
                    <p className="text-sm text-ink/70">
                      {t("Vers", "Verse")} {n.verse}
                    </p>
                  </div>
                  <p className="ayah shrink-0 text-[1.75rem] leading-tight text-ink" dir="rtl">
                    {n.uthmani}
                  </p>
                </div>
                <p className="text-[18px] text-ink/70">{remarkText(n.rule, n.counts, lang)}</p>
                <HearChips surah={surahNumber} verse={n.verse} indexInAyah={n.indexInAyah} recordingUrl={recordingUrl} time={n.time} />
              </li>
            ))}
          </ul>
          {more > 0 && (
            <p className="mt-2 text-sm text-ink/70">
              {t(`Och ${more} till, markerade med en prickad linje på sidan.`, `And ${more} more, marked with a dotted line on the page.`)}
            </p>
          )}
          <p className="mt-3 text-sm text-ink/70">
            {t(
              "En anmärkning är en ledtråd från en modell, inte en lärares ord, och ändrar inte dina poäng. Den säger bara till när den är ganska säker, så den missar också fel. Samma ord har en prickad linje på sidan.",
              "A remark is a hint from a model, not a teacher's word, and does not change your score. It speaks up only when it is fairly sure, so it also misses slips. The same word is marked with a dotted line on the page.",
            )}
          </p>
        </>
      )}
    </section>
  );
}
