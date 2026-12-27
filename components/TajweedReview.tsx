"use client";

import { SOUND_RULES, remarkText } from "@/lib/tajweed/remark";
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
  return (
    <section className="mt-5 rounded-xl border border-ink/10 bg-surface p-4" aria-labelledby="tajweed-heading">
      <h3 id="tajweed-heading" className="text-xs font-semibold uppercase tracking-wide text-ink/60">
        Tajweed
      </h3>
      <p className="mt-1 text-sm font-semibold text-ink/70">{line}</p>
      {notes.length > 0 && (
        <>
          <ul className="mt-3 grid gap-2.5 [grid-template-columns:repeat(auto-fill,minmax(min(100%,22rem),1fr))]">
            {notes.slice(0, SHOWN).map((n) => (
              <li key={`${n.refIndex}-${n.rule}`} className="flex flex-col gap-2 rounded-lg bg-surface-2 px-3 py-2.5 ring-1 ring-ink/5">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-ink">{SOUND_RULES[n.rule].label}</p>
                    <p className="text-xs text-ink/60">Verse {n.verse}</p>
                  </div>
                  <p className="ayah shrink-0 text-2xl leading-tight text-ink" dir="rtl">
                    {n.uthmani}
                  </p>
                </div>
                <p className="text-sm text-ink/75">{remarkText(n.rule, n.counts)}</p>
                <HearChips surah={surahNumber} verse={n.verse} indexInAyah={n.indexInAyah} recordingUrl={recordingUrl} time={n.time} />
              </li>
            ))}
          </ul>
          {notes.length > SHOWN && <p className="mt-2 text-sm text-ink/60">And {notes.length - SHOWN} more, marked with a dotted line on the page.</p>}
          <p className="mt-3 text-xs text-ink/60">
            A remark is a hint from a model, not a teacher&apos;s word, and does not change your score. It speaks up only when it is
            fairly sure, so it also misses slips. The same word is marked with a dotted line on the page.
          </p>
        </>
      )}
    </section>
  );
}
