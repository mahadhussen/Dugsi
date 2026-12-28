"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import SurahPicker from "./SurahPicker";
import ReciterPicker from "./ReciterPicker";
import BookView from "./BookView";
import ListenPlayer, { ListenOptions } from "./ListenPlayer";
import SelectionPlay from "./SelectionPlay";
import VerseSheet from "./VerseSheet";
import PageHeader from "./PageHeader";
import OptionsSheet from "./OptionsSheet";
import { Icon } from "./Icon";
import { useT } from "@/lib/i18n";
import { seek, useListen } from "@/lib/listen-engine";
import { loadSurah, surahMeta, type Surah } from "@/lib/quran";
import { PAGE_COUNT, pageOf, pageStart, surahStartingOn } from "@/lib/quran/layout";
import { useReaderPosition } from "@/lib/reader-store";
import { getReading, setReading, useReading, type Reading } from "@/lib/reading-store";

/** The page before its text has come: the same frame, empty, so nothing jumps. */
const Waiting = () => (
  <div className="book" aria-busy="true">
    <div className="book-pages">
      <div className="mpage" />
    </div>
  </div>
);

// Reciting (the follower, the listening engine, the list of Quran words) is
// fetched only when reciting is opened, so reading and listening load lighter.
const Reciter = dynamic(() => import("./Reciter"), { ssr: false, loading: Waiting });

/** Deep links: /quran?surah=2&verse=255, &from=1&to=5, ?page=440, &mode=listen. */
function applyUrl(): void {
  if (typeof window === "undefined") return;
  const q = new URLSearchParams(window.location.search);
  if (!q.toString()) return;
  const num = (k: string) => {
    const v = Number(q.get(k));
    return v > 0 ? v : undefined;
  };
  const patch: Partial<Reading> = {};
  const mode = q.get("mode");
  if (mode === "listen" || mode === "recite") patch.mode = mode;
  let surah = num("surah");
  let verse = num("verse");
  const page = num("page");
  if (!surah && page && page <= PAGE_COUNT) {
    const opening = surahStartingOn(page);
    if (opening) {
      surah = opening;
      verse = 1;
    } else {
      const s = pageStart(page);
      surah = s.surah;
      verse = s.ayah;
    }
  }
  if (surah && surah >= 1 && surah <= 114) {
    const m = surahMeta(surah)!;
    const clamp = (v: number | undefined) => (v ? Math.max(1, Math.min(m.ayahCount, v)) : undefined);
    const from = clamp(num("from"));
    const to = clamp(num("to"));
    patch.surah = surah;
    patch.range = from && to && to >= from && m.ayahCount > 10 ? { from, to } : null;
    // Listening has no range of its own: it opens where the range begins.
    patch.verse = clamp(verse) ?? ((patch.mode ?? getReading().mode) === "listen" ? patch.range?.from : undefined);
  }
  if (Object.keys(patch).length) setReading(patch);
}

/**
 * The Quran as a book, with two things to do under the page: Listen (the
 * Sheikh reads, and his verse is lit) and Recite (you read, and the words turn
 * green, gold or grey). Everything else is behind the button at the top.
 */
export default function QuranReader() {
  const t = useT();
  const reading = useReading();
  const pos = useReaderPosition();

  const [ready, setReady] = useState(false);
  const [surah, setSurah] = useState<Surah | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [options, setOptions] = useState(false);
  const [recording, setRecording] = useState(false);
  const closeOptions = useCallback(() => setOptions(false), []);

  useEffect(() => {
    applyUrl();
    setReady(true);
  }, []);

  const meta = surahMeta(reading.surah)!;
  const { range, mode } = reading;
  const reciting = mode === "recite";
  // A chosen range is practised like a short surah: whole range visible and scored.
  const trackProgress = meta.ayahCount > 10 && !range && reciting;

  // Load the chosen surah. The text already on screen stays until the new one
  // is ready: blanking it would unmount the reader mid-recitation, which is
  // exactly the stutter we removed.
  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    loadSurah(reading.surah)
      .then((s) => !cancelled && setSurah(s))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [reading.surah, attempt]);

  // Where the practised range starts in the whole surah's word list.
  const wordOffset = useMemo(() => {
    if (!surah || !range || surah.number !== reading.surah) return 0;
    let n = 0;
    for (const a of surah.ayat) {
      if (a.number >= range.from) break;
      n += a.words.length;
    }
    return n;
  }, [surah, range, reading.surah]);
  const ayat = useMemo(() => {
    if (!surah) return null;
    // A range belongs to the surah it was chosen for, never to the one still
    // on screen while the next loads.
    if (!range || surah.number !== reading.surah) return surah.ayat;
    return surah.ayat.filter((a) => a.number >= range.from && a.number <= range.to);
  }, [surah, range, reading.surah]);

  const open = (id: number, verse?: number) => setReading({ surah: id, verse: verse ?? 1, range: null });
  // The recitation flowing into the next surah moves the reader with it.
  const followSurah = useCallback((id: number) => setReading({ surah: id, verse: undefined }), []);

  const pageNow = pos.surah === meta.id && pos.page ? pos.page : pageOf(meta.id, 1);
  const asked = surah?.number === reading.surah ? reading.verse : undefined;
  const sheet = (extra: React.ReactNode) =>
    options ? (
      <OptionsSheet surahId={reading.surah} ayahCount={meta.ayahCount} range={range} reciting={reciting} busy={recording} onClose={closeOptions}>
        {extra}
      </OptionsSheet>
    ) : null;

  return (
    <>
      <PageHeader
        back={{ href: "/surahs/", label: t("Alla suror", "All surahs") }}
        title={meta.transliteration}
        sub={
          <>
            {t("Sida", "Page")} {pageNow}
            {range && reciting && <span>{range.from === range.to ? t(`, övar vers ${range.from}`, `, practising verse ${range.from}`) : t(`, övar vers ${range.from} till ${range.to}`, `, practising verses ${range.from} to ${range.to}`)}</span>}
          </>
        }
        right={
          <>
            <button onClick={() => window.dispatchEvent(new Event("dugsi:open-picker"))} disabled={recording} aria-label={t("Sök i Koranen", "Search the Quran")} className="icon-btn">
              <Icon name="search" />
            </button>
            <button onClick={() => setOptions(true)} aria-label={t("Röst, text och betydelse", "Voice, text and meaning")} className="icon-btn">
              <Icon name="gear" />
            </button>
          </>
        }
      />
      <SurahPicker current={reading.surah} onSelect={open} />
      <ReciterPicker />

      <main>
        {failed ? (
          <div role="alert" className="grid min-h-[60vh] place-content-center gap-4 px-[var(--gutter)] text-center text-lg">
            <p>{t("Suran gick inte att hämta. Kontrollera internet.", "The surah could not be fetched. Check the internet.")}</p>
            <button onClick={() => setAttempt((n) => n + 1)} className="btn-outline">
              {t("Försök igen", "Try again")}
            </button>
          </div>
        ) : !ready || !surah || !ayat ? (
          <Waiting />
        ) : reciting ? (
          <Reciter ayat={ayat} surahNumber={surah.number} trackProgress={trackProgress} wordOffset={wordOffset} onRecordingChange={setRecording} sheet={sheet} />
        ) : (
          <ListenSection surah={surah} startVerse={asked} onSurahChange={followSurah} />
        )}
        {!reciting &&
          sheet(
            <ListenOptions
              surahId={reading.surah}
              onVoice={() => {
                closeOptions();
                window.dispatchEvent(new Event("dugsi:open-reciters"));
              }}
            />,
          )}
        <SelectionPlay />
        <VerseSheet disabled={recording} />
      </main>
    </>
  );
}

/** Listening: the verse the Sheikh is reading is lit, his word turns green,
 *  and the book turns its pages with him. */
function ListenSection({ surah, startVerse, onSurahChange }: { surah: Surah; startVerse?: number; onSurahChange: (id: number) => void }) {
  const { playing } = useListen();
  const [pos, setPos] = useState<{ verse: number; word: number } | null>(null);
  const offsets = useMemo(() => {
    const o = new Map<number, number>();
    let acc = 0;
    for (const a of surah.ayat) {
      o.set(a.number, acc);
      acc += a.words.length;
    }
    return o;
  }, [surah]);
  const lit = pos && offsets.has(pos.verse) ? pos.verse : undefined;
  // word -1: a whole-surah recording, where we know the verse but not the word.
  const activeIndex = lit !== undefined && pos!.word >= 0 ? offsets.get(lit)! + pos!.word : undefined;
  return (
    <BookView ayat={surah.ayat} surahNumber={surah.number} lit={lit} activeIndex={activeIndex} live={playing} onTurn={(verse) => seek({ surah: surah.number, verse })}>
      <ListenPlayer surahId={surah.number} startVerse={startVerse} onSurahChange={onSurahChange} onWordChange={setPos} />
    </BookView>
  );
}
