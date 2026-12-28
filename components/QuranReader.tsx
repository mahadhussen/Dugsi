"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import SurahPicker from "./SurahPicker";
import ReciterPicker from "./ReciterPicker";
import ReciterAvatar from "./ReciterAvatar";
import SurahView from "./SurahView";
import ListenPlayer from "./ListenPlayer";
import SelectionPlay from "./SelectionPlay";
import VerseSheet from "./VerseSheet";
import PageHeader from "./PageHeader";
import OptionsSheet from "./OptionsSheet";
import Legend from "./Legend";
import { NavIcon, type IconName } from "./BottomNav";
import { surahMeta, loadSurah, type Surah } from "@/lib/quran";
import { withTranslation } from "@/lib/quran/translations";
import { getReading, useReading, setReading, type Mode, type Reading } from "@/lib/reading-store";
import { useReciter } from "@/lib/reciter-store";
import { placeIn, rememberPlace, useReaderPosition } from "@/lib/reader-store";
import { switchMode } from "@/lib/switch-mode";
import { useSettings } from "@/lib/settings";
import { useAuth } from "@/lib/supabase/AuthProvider";

// Reciting (the follower, the listening engine, the list of Quran words) is
// fetched only when reciting is opened, so reading and listening load lighter.
const Reciter = dynamic(() => import("./Reciter"), {
  ssr: false,
  loading: () => (
    <div className="flex justify-center py-16 text-ink/70">
      <span className="h-8 w-8 animate-spin rounded-full border-4 border-gold border-t-transparent" />
    </div>
  ),
});
import { loadFurthest, resetFurthest } from "@/lib/supabase/progress";
import { PAGE_COUNT, pageOf, pageStart, surahStartingOn } from "@/lib/quran/layout";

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
    patch.verse = clamp(verse) ?? (mode === "listen" ? patch.range?.from : undefined);
  }
  if (Object.keys(patch).length) setReading(patch);
}

/**
 * The Quran page: the printed mushaf with two ways to use it, Listen (the
 * Sheikh reads, words turn green) and Recite (you read, words turn green,
 * gold or grey). The surah and Sheikh are chosen on the home page and can be
 * changed from the header here.
 */
export default function QuranReader() {
  const reading = useReading();
  const { reciter } = useReciter();
  const settings = useSettings();
  const { user } = useAuth();
  const userId = user?.id ?? null;
  // English is part of the text; another language is fetched only when shown.
  const lang = settings.showTranslation ? settings.translationLang : "en";
  const pos = useReaderPosition();

  const [ready, setReady] = useState(false);
  const [surah, setSurah] = useState<Surah | null>(null);
  const [loading, setLoading] = useState(true);
  const [options, setOptions] = useState(false);
  const [resumeVerse, setResumeVerse] = useState(0);

  useEffect(() => {
    applyUrl();
    setReady(true);
  }, []);

  const meta = surahMeta(reading.surah)!;
  const isLong = meta.ayahCount > 10;
  const range = reading.range;
  // A chosen range is practised like a short surah: whole range visible and scored.
  const trackProgress = isLong && !range && reading.mode === "recite";

  // Load the chosen surah. The text already on screen stays until the new one
  // is ready: blanking it would unmount the reader mid-recitation, which is
  // exactly the stutter we removed.
  useEffect(() => {
    let cancelled = false;
    loadSurah(reading.surah)
      .then((s) => withTranslation(s, lang))
      .then((s) => {
        if (!cancelled) {
          setSurah(s);
          setLoading(false);
        }
      })
      .catch(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [reading.surah, lang]);

  // Where the reader left off (from their account, or this device).
  useEffect(() => {
    // Settled once, when the surah opens: a line that came and went above the
    // text would move the page under the reader's finger.
    if (!trackProgress || !surah || getReading().verse) {
      setResumeVerse(0);
      return;
    }
    const place = placeIn(reading.surah);
    if (place) {
      setResumeVerse(place);
      return;
    }
    let cancelled = false;
    loadFurthest(userId, reading.surah).then((v) => !cancelled && setResumeVerse(v));
    return () => {
      cancelled = true;
    };
  }, [trackProgress, surah, reading.surah, userId]);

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
    // A range belongs to the surah it was chosen for — never to the one still
    // on screen while the next loads.
    if (!range || surah.number !== reading.surah) return surah.ayat;
    return surah.ayat.filter((a) => a.number >= range.from && a.number <= range.to);
  }, [surah, range, reading.surah]);

  const selectSurah = (id: number, verse?: number) => {
    // A verse was asked for: SurahView goes to it, in this surah or another.
    if (verse) return setReading({ surah: id, verse, range: null });
    if (id === reading.surah) return;
    // Listening starts a surah over; reciting carries on where you were.
    setReading({ surah: id, verse: reading.mode === "listen" ? 1 : undefined });
  };
  // The recitation flowing into the next surah moves the reader with it.
  const followSurah = useCallback((id: number) => {
    setReading({ surah: id, verse: undefined });
  }, []);
  const setMode = (mode: Mode) => switchMode(mode);
  const startOver = () => {
    if (trackProgress) resetFurthest(userId, reading.surah);
    setResumeVerse(0);
    rememberPlace(reading.surah, 1, pageOf(reading.surah, 1));
    setReading({ verse: 1 });
  };

  const [recording, setRecording] = useState(false);
  const showing = ready && !loading && surah && ayat;
  // The verse asked for belongs to the surah asked for, not to the one still on screen.
  const verseNow = pos.surah === meta.id ? pos.verse : 1;
  const pageNow = pos.surah === meta.id && pos.page ? pos.page : "…";
  const asked = surah?.number === reading.surah ? reading.verse : undefined;

  return (
    <>
      <PageHeader
        back={{ href: "/", label: "Home" }}
        title={
          <button
            onClick={() => window.dispatchEvent(new Event("dugsi:open-picker"))}
            disabled={recording}
            className="flex max-w-full items-center gap-1 text-left"
            aria-label={`${meta.transliteration}. Change surah or search the Quran`}
          >
            <span className="truncate">{meta.transliteration}</span>
            <NavIcon name="search" className="h-5 w-5 shrink-0 text-ink/70 sm:hidden" />
            <NavIcon name="chevron" className="hidden h-5 w-5 shrink-0 rotate-90 text-ink/70 sm:block" />
          </button>
        }
        sub={
          <>
            <span className="sm:hidden">
              {meta.id}:{verseNow} · p. {pageNow}
            </span>
            <span className="hidden sm:inline">
              Surah {meta.id} · Page {pageNow} · Verse {verseNow}
            </span>
          </>
        }
        right={
          <>
            {/* On a phone the surah's name needs the room, and opens the search too. */}
            <span className="hidden sm:block">
              <button onClick={() => window.dispatchEvent(new Event("dugsi:open-picker"))} disabled={recording} aria-label="Search the Quran" className="icon-btn disabled:opacity-40">
                <NavIcon name="search" className="h-7 w-7" />
              </button>
            </span>
            <button
              onClick={() => window.dispatchEvent(new Event("dugsi:open-reciters"))}
              aria-label={`Sheikh: ${reciter.name}. Change`}
              className="flex shrink-0 items-center gap-2 rounded-full border-2 border-ink/10 bg-surface p-0.5 transition hover:border-emerald/50 sm:pr-3"
            >
              <ReciterAvatar reciter={reciter} size={36} />
              <span className="hidden max-w-[7rem] truncate text-sm font-bold text-ink sm:block">{reciter.name}</span>
            </button>
            <button onClick={() => setOptions(true)} aria-label="Options" className="icon-btn">
              <NavIcon name="gear" className="h-7 w-7" />
            </button>
          </>
        }
      />
      <SurahPicker current={reading.surah} onSelect={selectSurah} />
      <ReciterPicker />
      {options && <OptionsSheet surahId={reading.surah} ayahCount={meta.ayahCount} range={range} onClose={() => setOptions(false)} />}

      <main className="reader mx-auto max-w-3xl px-3 pb-8 pt-3 sm:px-4 min-[1200px]:max-w-none min-[1200px]:px-[var(--gutter)]">
        {/* Listen or recite */}
        <div className="mx-auto mb-3 grid max-w-3xl grid-cols-2 gap-1 rounded-2xl border-2 border-ink/10 bg-surface p-1">
          <ModeButton on={reading.mode === "listen"} icon="play" label="Listen" onClick={() => setMode("listen")} />
          <ModeButton on={reading.mode === "recite"} icon="mic" label="Recite" onClick={() => setMode("recite")} />
        </div>

        {range && reading.mode === "recite" && (
          <p className="mb-3 text-center text-sm font-semibold text-ink/70">
            Practising verses {range.from}–{range.to} only.{" "}
            <button onClick={() => setReading({ range: null })} className="underline underline-offset-2 hover:text-ink">
              Whole surah
            </button>
          </p>
        )}
        {resumeVerse > 1 && reading.mode === "recite" && (
          <p className="mb-3 text-center text-sm font-semibold text-ink/70">
            Continuing from verse {resumeVerse}.{" "}
            <button onClick={startOver} className="underline underline-offset-2 hover:text-ink">
              Start from the beginning
            </button>
          </p>
        )}

        {!showing ? (
          <div className="flex justify-center py-16 text-ink/70">
            <span className="h-8 w-8 animate-spin rounded-full border-4 border-gold border-t-transparent" />
          </div>
        ) : reading.mode === "recite" ? (
          <Reciter ayat={ayat} surahNumber={surah.number} trackProgress={trackProgress} wordOffset={wordOffset} onRecordingChange={setRecording} />
        ) : (
          <ListenSection surah={surah} surahId={surah.number} startVerse={asked} onSurahChange={followSurah} />
        )}

        <SelectionPlay />
        <VerseSheet disabled={recording} />

        {settings.showTajweed && showing && (
          <div className="mt-8">
            <Legend />
          </div>
        )}
      </main>
    </>
  );
}

function ModeButton({ on, icon, label, onClick }: { on: boolean; icon: IconName; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      className={`flex h-12 items-center justify-center gap-2 rounded-xl text-lg font-extrabold transition ${
        on ? "bg-emerald text-white shadow-soft" : "text-ink/70 hover:bg-ink/5"
      }`}
    >
      <NavIcon name={icon} className="h-6 w-6" />
      {label}
    </button>
  );
}

/** Listening: the pages, with the word the Sheikh is reciting turning green,
 *  and the player docked below. */
function ListenSection({
  surah,
  surahId,
  startVerse,
  onSurahChange,
}: {
  surah: Surah;
  surahId: number;
  startVerse?: number;
  onSurahChange: (id: number) => void;
}) {
  const settings = useSettings();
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
  // word -1: a whole-surah recording, where we know the verse but not the
  // word — the whole verse lights up (and the page follows its first word).
  const activeIndex = pos && offsets.has(pos.verse) ? offsets.get(pos.verse)! + Math.max(0, pos.word) : undefined;
  // The lit verse is coloured through the words' surah:verse tag, so the
  // tajweed colours stay on everywhere else on the page.
  const litCss =
    pos && pos.word === -1
      ? `.karaoke [data-sv="${surahId}:${pos.verse}"], .karaoke [data-sv="${surahId}:${pos.verse}"] .word { color: var(--good) !important; }`
      : "";
  const onWordChange = useCallback((p: { verse: number; word: number } | null) => setPos(p), []);

  return (
    <div className="space-y-4">
      {litCss && <style>{litCss}</style>}
      <div className="karaoke">
        <SurahView
          ayat={surah.ayat}
          surahNumber={surahId}
          showTajweed={settings.showTajweed}
          activeIndex={activeIndex}
          showTranslation={settings.showTranslation}
          showTranslit={settings.showTranslit}
          initialTopVerse={startVerse}
        />
      </div>
      <ListenPlayer surahId={surahId} startVerse={startVerse} onSurahChange={onSurahChange} onWordChange={onWordChange} />
    </div>
  );
}
