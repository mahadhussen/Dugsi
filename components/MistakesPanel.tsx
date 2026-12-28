"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useT, type T } from "@/lib/i18n";
import { loadSurah, flattenAyat, surahMeta } from "@/lib/quran";
import type { WordMistake } from "@/lib/supabase/progress";
import { readHistory } from "@/lib/history";
import { weakSpots, type WeakSpot, type VerseIndex } from "@/lib/memory/weak-spots";
import { listTakes, takeId, type StoredRecording } from "@/lib/recordings";
import { clipForMistake } from "@/lib/review";
import { HearChips } from "./MistakeReview";

interface Resolved extends WeakSpot {
  uthmani: string;
  indexInAyah: number;
  translit?: string;
  /** The recording of the latest recitation in which this word was a
   *  mistake, and where in it the word is: your own mistake, to hear. */
  mine?: { take: StoredRecording; time?: { start: number; end: number } };
}

const STATE_LABEL: Record<WeakSpot["state"], [sv: string, en: string]> = {
  slipping: ["Går fortfarande fel", "Still slipping"],
  improving: ["Går bättre", "Getting better"],
  fixed: ["Rättat", "Put right"],
};

/** How this word has gone wrong, in one line. The same facts as
 *  lib/memory/weak-spots describe(), in the app's language. */
function howItWent(t: T, s: WeakSpot): string {
  const times = (n: number) => t(`${n} ${n === 1 ? "gång" : "gånger"}`, `${n} ${n === 1 ? "time" : "times"}`);
  const parts: string[] = [];
  if (s.skipped) parts.push(`${t("överhoppat", "skipped")} ${times(s.skipped)}`);
  if (s.wrong) {
    const top = s.heard[0];
    if (!top) parts.push(`${t("sagt fel", "said wrong")} ${times(s.wrong)}`);
    else
      parts.push(
        `${t("du sa", "you said")} ${t("”", "“")}\u2068${top.text}\u2069”${top.n > 1 ? ` ${times(top.n)}` : ""}${s.wrong > top.n ? ` (${t("fel", "wrong")} ${times(s.wrong)} ${t("sammanlagt", "in all")})` : ""}`,
      );
  }
  return parts.join(" · ");
}

/** Every word this reader has slipped on: how (skipped, or said as what), whether
 *  it has been put right since, and whether it is due for practice — with the
 *  Sheikh reading the verse and a one-tap way to practise exactly there. */
export default function MistakesPanel({ words }: { words: WordMistake[] }) {
  const t = useT();
  const [resolved, setResolved] = useState<Resolved[] | null>(null);
  const [filter, setFilter] = useState<number | "all">("all");

  useEffect(() => {
    let cancelled = false;
    const rows = readHistory();
    const surahs = Array.from(new Set([...words.map((w) => w.surah), ...rows.filter((r) => r.mistakes?.length).map((r) => r.surah)]));
    const surahsLoaded = Promise.all(surahs.map((s) => loadSurah(s).then((x) => [s, flattenAyat(x.ayat)] as const)));
    void Promise.all([surahsLoaded, listTakes()]).then(([pairs, takes]) => {
      if (cancelled) return;
      const verses: VerseIndex = new Map(pairs.map(([s, flat]) => [s, flat.map((f) => f.ayah)]));
      const flat = new Map(pairs);
      const byId = new Map(takes.map((x) => [takeId(x.surah, x.createdAt), x]));
      const out: Resolved[] = [];
      for (const s of weakSpots(rows, verses, new Date())) {
        const fw = flat.get(s.surah)?.[s.i];
        if (!fw) continue;
        // The newest recitation that got this word wrong and still has its recording.
        let mine: Resolved["mine"];
        for (const r of rows) {
          if (r.surah !== s.surah || !r.take) continue;
          const m = r.mistakes?.find((x) => x.i === s.i);
          const take = m && byId.get(takeId(r.surah, r.take));
          if (!m || !take) continue;
          mine = { take, time: clipForMistake(take.times, s.i, m.h === null) };
          break;
        }
        out.push({ ...s, uthmani: fw.word.uthmani, translit: fw.word.translit, indexInAyah: fw.indexInAyah, mine });
      }
      setResolved(out);
    });
    return () => {
      cancelled = true;
    };
  }, [words]);

  const surahOptions = useMemo(() => Array.from(new Set((resolved ?? []).map((w) => w.surah))).sort((a, b) => a - b), [resolved]);
  const shown = useMemo(() => (resolved ?? []).filter((w) => filter === "all" || w.surah === filter), [resolved, filter]);
  const due = shown.filter((w) => w.due).length;

  if (!resolved) return <p className="text-sm text-ink/70">{t("Hämtar…", "Loading…")}</p>;
  if (resolved.length === 0) {
    return (
      <p className="text-[18px] text-ink/70">
        {t("Inga fel sparade än. När du läser själv samlas de ord du missar här, så att du kan öva på dem.", "No mistakes saved yet. When you recite, the words you miss are collected here so you can practise them.")}
      </p>
    );
  }

  return (
    <div>
      {surahOptions.length > 1 && (
        <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label={t("Välj sura", "Choose surah")}>
          <FilterChip on={filter === "all"} onClick={() => setFilter("all")} label={t("Alla", "All")} />
          {surahOptions.map((s) => (
            <FilterChip key={s} on={filter === s} onClick={() => setFilter(s)} label={surahMeta(s)?.transliteration ?? String(s)} />
          ))}
        </div>
      )}
      {due > 0 && (
        <p className="mb-2 text-[18px] text-ink/70">
          {t(
            `${due} ord är dags att öva på i dag. Det är ord du har missat och inte läst rätt sedan dess.`,
            `${due} word${due > 1 ? "s are" : " is"} due for practice today: the ones you slipped on and have not recited cleanly since.`,
          )}
        </p>
      )}
      <ul className="rows">
        {shown.slice(0, 60).map((w) => {
          const meta = surahMeta(w.surah);
          const long = (meta?.ayahCount ?? 0) > 10;
          const href = long ? `/quran?surah=${w.surah}&from=${w.verse}&to=${w.verse}&mode=recite` : `/quran?surah=${w.surah}&verse=${w.verse}&mode=recite`;
          return (
            <li key={`${w.surah}:${w.i}`} className="flex min-h-16 flex-col gap-2 border-b border-ink/10 py-3">
              <div className="min-w-0">
                <div className="ayah text-[1.75rem] leading-tight text-ink" dir="rtl">
                  {w.uthmani}
                </div>
                <div className="text-sm text-ink/70">
                  <span className={w.state === "fixed" ? "text-emerald-bright" : w.skipped + w.wrong >= 3 ? "text-bad" : "text-ink"}>{howItWent(t, w)}</span>
                  {` · ${meta?.transliteration ?? "Sura " + w.surah}, ${t("vers", "verse")} ${w.verse}`}
                </div>
                <div className="text-sm text-ink/70">
                  {t(...STATE_LABEL[w.state])}
                  {w.cleanSince > 0 && w.state !== "fixed" ? ` · ${t(`rätt ${w.cleanSince} ${w.cleanSince === 1 ? "gång" : "gånger"} sedan dess`, `${w.cleanSince} clean since`)}` : ""}
                  {w.due ? ` · ${t("öva i dag", "due today")}` : ""}
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <HearChips surah={w.surah} verse={w.verse} indexInAyah={w.indexInAyah} recording={w.mine?.take.blob} time={w.mine?.time} />
                <Link href={href} className="press ml-auto flex min-h-12 items-center rounded-xl bg-emerald px-4 text-sm font-semibold text-white">
                  {t("Öva", "Practise")}
                </Link>
              </div>
            </li>
          );
        })}
      </ul>
      {shown.length > 60 && <p className="mt-2 text-sm text-ink/70">{t(`Visar 60 av ${shown.length}.`, `Showing 60 of ${shown.length}.`)}</p>}
    </div>
  );
}

function FilterChip({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} className="choice min-h-12 px-4">
      {label}
    </button>
  );
}
