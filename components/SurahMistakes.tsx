"use client";

import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n";
import { loadSurah, flattenAyat } from "@/lib/quran";
import { loadRecording } from "@/lib/recordings";
import { clipForMistake } from "@/lib/review";
import MistakeReview, { HearYourselfButton, type Mistake } from "./MistakeReview";
import type { StoredMistake } from "@/lib/supabase/progress";

/** Reviews the words you've previously got wrong in a surah: the qari for each,
 *  and — when this surah has been recited on this device — "You" to replay
 *  yourself at each mistake. When there's no recording, it says so explicitly
 *  instead of silently hiding buttons. */
export default function SurahMistakes({
  surahNumber,
  stored,
}: {
  surahNumber: number;
  stored: StoredMistake[];
}) {
  const t = useT();
  const [mistakes, setMistakes] = useState<Mistake[] | null>(null);
  const [recordingUrl, setRecordingUrl] = useState<string | undefined>(undefined);
  const [hasRecording, setHasRecording] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let url: string | undefined;

    void Promise.all([loadSurah(surahNumber), loadRecording(surahNumber)]).then(([s, rec]) => {
      if (cancelled) return;
      const flat = flattenAyat(s.ayat);
      const times = rec?.times ?? {};
      setHasRecording(!!rec);
      if (rec) {
        url = URL.createObjectURL(rec.blob);
        setRecordingUrl(url);
      }
      const items: Mistake[] = stored
        .map((m): Mistake | null => {
          const fw = flat[m.i];
          return fw
            ? {
                refIndex: m.i,
                uthmani: fw.word.uthmani,
                translit: fw.word.translit,
                heard: m.h,
                verse: fw.ayah,
                indexInAyah: fw.indexInAyah,
                skipped: m.h === null,
                time: clipForMistake(times, m.i, m.h === null),
              }
            : null;
        })
        .filter((x): x is Mistake => x !== null);
      setMistakes(items);
    });

    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [surahNumber, stored]);

  if (!mistakes) {
    return <p className="py-3 text-sm text-ink/70">{t("Hämtar…", "Loading…")}</p>;
  }
  if (mistakes.length === 0) {
    return (
      <p className="py-3 text-sm text-ink/70">
        {t("Inga sparade fel här än. Läs suran själv, så sparas de ord du missar här.", "No saved mistakes here yet. Recite this surah and the words you miss are saved here.")}
      </p>
    );
  }
  return (
    <div>
      {hasRecording ? (
        <div className="flex pt-2">
          <HearYourselfButton recordingUrl={recordingUrl} />
        </div>
      ) : (
        <p className="pt-2 text-sm text-ink/70">
          {t(
            "Den här enheten har ingen inspelning av suran än. Läs den själv här en gång, så kan du höra dig själv vid varje fel.",
            "There is no recording of this surah on this device yet. Recite it here once and you can hear yourself at each mistake.",
          )}
        </p>
      )}
      <MistakeReview mistakes={mistakes} surahNumber={surahNumber} recordingUrl={recordingUrl} />
    </div>
  );
}
