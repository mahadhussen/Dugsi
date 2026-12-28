"use client";

import { placeIn } from "@/lib/reader-store";
import { useReading } from "@/lib/reading-store";
import { switchMode } from "@/lib/switch-mode";
import { useCallback, useEffect, useRef, useState } from "react";
import { useReciter } from "@/lib/reciter-store";
import { hasPerAyahAudio } from "@/lib/audio-quran";
import { surahMeta } from "@/lib/quran";
import { loadTimings, wordAt, type SurahTimings } from "@/lib/quran/timings";
import {
  audioCacheSupported,
  forgetSurah,
  saveSurah,
  savedFiles,
  type SaveProgress,
} from "@/lib/audio-cache";
import {
  clearLoop,
  liveAudio,
  next as engineNext,
  pause as enginePause,
  play as enginePlay,
  previous as enginePrev,
  repeatRange,
  seek,
  setRate,
  setReciter,
  setRepeat,
  useListen,
} from "@/lib/listen-engine";

interface Props {
  /** Surah currently shown in the reader. */
  surahId: number;
  /** Keep the reader in sync as the recitation flows into the next surah. */
  onSurahChange: (id: number) => void;
  /** Word being recited right now (verse, index in verse), or null. Only for
   *  Sheikhs with word timings; word -1 = the whole verse (surah recordings). */
  onWordChange?: (pos: { verse: number; word: number } | null) => void;
  /** Verse to start from (a bookmark or a deep link). */
  startVerse?: number;
}

/**
 * A hands-free listening player: press play and Dugsi recites verse by verse in
 * your chosen Sheikh's voice, then flows straight into the next surah — so you
 * can listen to the whole Quran, e.g. while driving. The sound itself is driven
 * by lib/listen-engine.ts, which keeps the next ayah loaded and ready, so there
 * is no pause between verses and none between surahs either. This component is
 * the controls: the buttons, the lock-screen card, and saving a surah to the
 * device so it plays with no network at all.
 */
export default function ListenPlayer({ surahId, onSurahChange, onWordChange, startVerse }: Props) {
  const { reciter, reciterId } = useReciter();
  const listen = useListen();
  const meta = surahMeta(surahId)!;
  const ayahCount = meta.ayahCount;
  const verse = listen.at.surah === surahId ? listen.at.verse : 1;
  // "surah": one file per surah with verse timings — no gaps, the verse lights
  // up, steps and repeats go verse by verse. "ayah": one file per verse, words
  // light up where word timings exist. "file": one file per surah without
  // timings — the controls step surah by surah.
  const perAyah = listen.mode !== "file" && (listen.mode === "surah" || hasPerAyahAudio(reciter));
  const surahFile = listen.mode === "surah";

  const [timings, setTimings] = useState<SurahTimings | null>(null);

  // The engine plays in whichever voice is chosen, and keeps the same ayah
  // when the listener switches Sheikh mid-recitation.
  useEffect(() => {
    setReciter(reciterId);
  }, [reciterId]);

  // Opening the player lines the recitation up with the page on screen — the
  // engine may still be sitting where a previous visit left it — and closing it
  // stops the sound.
  const opening = useRef({ surahId, startVerse });
  useEffect(() => {
    const { surahId: s, startVerse: v } = opening.current;
    seek({ surah: s, verse: v ?? placeIn(s) ?? 1 });
    return () => enginePause();
  }, []);

  // Two-way sync with the reader, without the two chasing each other: a surah
  // picked in the reader moves the recitation, and a recitation that flows into
  // the next surah moves the reader.
  const shownSurah = useRef(surahId);
  const settled = useRef(false);
  useEffect(() => {
    if (surahId === shownSurah.current) return;
    shownSurah.current = surahId;
    seek({ surah: surahId, verse: placeIn(surahId) ?? 1 });
  }, [surahId]);

  useEffect(() => {
    // The first pass still sees where the engine was before we lined it up.
    if (!settled.current) {
      settled.current = true;
      return;
    }
    if (listen.at.surah === shownSurah.current) return;
    shownSurah.current = listen.at.surah;
    onSurahChange(listen.at.surah);
  }, [listen.at.surah, onSurahChange]);

  // A bookmark or a deep link opens at its verse.
  const { jump } = useReading();
  const linked = useRef(jump);
  useEffect(() => {
    if (jump === linked.current || !startVerse) return;
    linked.current = jump;
    if (startVerse <= ayahCount) seek({ surah: surahId, verse: startVerse });
  }, [jump, startVerse, surahId, ayahCount]);

  // Word timings for this Sheikh + surah (quran-align data), for read-along.
  useEffect(() => {
    let cancelled = false;
    setTimings(null);
    void loadTimings(reciterId, listen.at.surah).then((t) => !cancelled && setTimings(t));
    return () => {
      cancelled = true;
    };
  }, [reciterId, listen.at.surah]);

  // Follow the qari word by word while playing (or verse by verse without timings).
  useEffect(() => {
    if (!onWordChange) return;
    if (!perAyah || !listen.playing || listen.at.surah !== surahId) {
      onWordChange(null);
      return;
    }
    if (surahFile) {
      // The whole verse the Sheikh is reciting lights up.
      onWordChange({ verse: listen.at.verse, word: -1 });
      return;
    }
    let raf = 0;
    let last = -2;
    const at = listen.at.verse;
    const tick = () => {
      const a = liveAudio();
      const times = timings?.[String(at)];
      const w = a && times ? wordAt(times, a.currentTime * 1000) : 0;
      if (w !== last) {
        last = w;
        onWordChange({ verse: at, word: Math.max(0, w) });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [perAyah, surahFile, listen.playing, listen.at.surah, listen.at.verse, surahId, timings, onWordChange]);

  // Lock-screen / headphone controls, plus a "now playing" card on the phone.
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: perAyah ? `${meta.transliteration} · verse ${verse} of ${ayahCount}` : `${meta.transliteration} · full surah`,
        artist: reciter.name,
        album: "Dugsi — Listen to the Quran",
      });
    } catch {
      // Some browsers restrict MediaMetadata — safe to skip.
    }
  }, [perAyah, meta.transliteration, verse, ayahCount, reciter.name]);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    ms.setActionHandler("play", enginePlay);
    ms.setActionHandler("pause", enginePause);
    ms.setActionHandler("previoustrack", enginePrev);
    ms.setActionHandler("nexttrack", engineNext);
    return () => {
      ms.setActionHandler("play", null);
      ms.setActionHandler("pause", null);
      ms.setActionHandler("previoustrack", null);
      ms.setActionHandler("nexttrack", null);
    };
  }, []);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    navigator.mediaSession.playbackState = listen.playing ? "playing" : "paused";
  }, [listen.playing]);

  // Per ayah we know exactly where we are; in one long file we follow the clock.
  const [filePct, setFilePct] = useState(0);
  useEffect(() => {
    if (perAyah) return;
    setFilePct(0);
    const id = setInterval(() => {
      const a = liveAudio();
      const d = a?.duration ?? 0;
      setFilePct(a && d > 0 && Number.isFinite(d) ? Math.min(100, (a.currentTime / d) * 100) : 0);
    }, 500);
    return () => clearInterval(id);
  }, [perAyah, listen.at.surah]);

  // Repeat: off → this verse (until stopped) → this surah → off.
  const repeatMode: "off" | "verse" | "surah" = listen.loop ? "verse" : listen.repeat ? "surah" : "off";
  const cycleRepeat = () => {
    if (repeatMode === "off") {
      const at = { surah: surahId, verse };
      repeatRange(at, at, null);
    } else if (repeatMode === "verse") {
      clearLoop();
      setRepeat(true);
    } else {
      setRepeat(false);
    }
  };
  const loop = listen.loop;
  const loopLabel = loop
    ? loop.times === 1
      ? ` · reading ${loop.from.verse === loop.to.verse ? "this verse" : `verses ${loop.from.verse}–${loop.to.verse}`}`
      : loop.from.verse === loop.to.verse
      ? ` · repeating this verse${loop.times ? ` (${loop.done + 1}/${loop.times})` : ""}`
      : ` · repeating verses ${loop.from.verse}–${loop.to.verse}${loop.times ? ` (${loop.done + 1}/${loop.times})` : ""}`
    : listen.repeat
      ? " · repeating the surah"
      : "";

  const progress = perAyah ? (ayahCount > 1 ? ((verse - 1) / (ayahCount - 1)) * 100 : 0) : filePct;
  const rates = [0.75, 1, 1.25];
  const nextRate = () => setRate(rates[(rates.indexOf(listen.rate) + 1) % rates.length]);

  return (
    <div className="sticky bottom-[var(--dock)] z-30">
      <div className="listen-card card p-3">
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={cycleRepeat}
            aria-pressed={repeatMode !== "off"}
            aria-label={repeatMode === "verse" ? "Repeating this verse. Tap to repeat the surah" : repeatMode === "surah" ? "Repeating this surah. Tap to stop repeating" : "Repeat this verse"}
            title={repeatMode === "verse" ? "Repeating this verse" : repeatMode === "surah" ? "Repeating this surah" : "Repeat"}
            className={`relative grid h-12 w-12 shrink-0 place-items-center rounded-full border transition ${
              repeatMode !== "off" ? "border-emerald-bright bg-paper-deep text-emerald-bright" : "border-ink/15 text-ink/70 hover:border-ink/30"
            }`}
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor" aria-hidden>
              <path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z" />
            </svg>
            {repeatMode !== "off" && (
              <span className="absolute -bottom-1 -right-1 rounded-full bg-gold px-1 text-[10px] font-semibold leading-4 text-white">
                {repeatMode === "verse" ? "1" : "S"}
              </span>
            )}
          </button>

          <div className="flex items-center gap-3 max-[374px]:gap-0">
            <button onClick={enginePrev} aria-label={perAyah ? "Previous verse" : "Previous surah"} className="icon-btn h-14 w-14">
              <svg viewBox="0 0 24 24" className="h-8 w-8" fill="currentColor" aria-hidden>
                <path d="M6 6h2v12H6V6zm3.5 6l8.5 6V6l-8.5 6z" />
              </svg>
            </button>
            <button
              onClick={() => (listen.playing ? enginePause() : enginePlay())}
              aria-label={listen.playing ? "Pause" : "Play"}
              className="relative grid h-[4.5rem] w-[4.5rem] place-items-center rounded-full bg-emerald text-white transition hover:brightness-105 active:scale-95"
            >
              {/* Loading shows as a ring around the button — the button itself
                  always stays play/pause, so it never "disappears". */}
              {listen.status === "loading" && listen.playing && (
                <span className="pointer-events-none absolute -inset-1 animate-spin rounded-full border-4 border-emerald/20 border-t-emerald" aria-hidden />
              )}
              {listen.playing ? (
                <svg viewBox="0 0 24 24" className="h-10 w-10" fill="currentColor" aria-hidden>
                  <rect x="6" y="5" width="4" height="14" rx="1" />
                  <rect x="14" y="5" width="4" height="14" rx="1" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" className="h-10 w-10" fill="currentColor" aria-hidden>
                  <path d="M8 5v14l11-7z" />
                </svg>
              )}
            </button>
            <button onClick={engineNext} aria-label={perAyah ? "Next verse" : "Next surah"} className="icon-btn h-14 w-14">
              <svg viewBox="0 0 24 24" className="h-8 w-8" fill="currentColor" aria-hidden>
                <path d="M16 6h2v12h-2V6zM6 6l8.5 6L6 18V6z" />
              </svg>
            </button>
          </div>

          <button
            onClick={nextRate}
            aria-label={`Speed ${listen.rate}, tap to change`}
            className={`h-12 w-14 shrink-0 rounded-full border text-sm font-semibold transition ${
              listen.rate !== 1 ? "border-emerald-bright bg-paper-deep text-emerald-bright" : "border-ink/15 text-ink/70 hover:border-ink/30"
            }`}
          >
            {listen.rate}×
          </button>
        </div>

        <p className="mt-2 text-center text-sm font-semibold text-ink/70">
          {listen.status === "error"
            ? "Couldn't load the audio. Tap play to try again, or pick another Sheikh."
            : listen.playing
              ? perAyah
                ? `Verse ${verse} of ${ayahCount}${loopLabel}${listen.status === "loading" ? " · loading…" : ""}`
                : `Reciting ${meta.transliteration}${listen.repeat ? " · repeating" : ""}${listen.status === "loading" ? " · loading…" : ""}`
              : `Tap play to hear ${reciter.name} recite ${meta.transliteration}`}
        </p>
        <div className="listen-bar mt-2 h-1.5 overflow-hidden rounded-full bg-ink/10">
          <div className="h-full rounded-full bg-emerald transition-[width] duration-300" style={{ width: `${progress}%` }} />
        </div>

        {/* The switch at the top of the page is far away in a long surah, and
            going up there to press it would lose the place. */}
        <div className="mt-2 flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
          <button onClick={() => switchMode("recite", true)} className="-my-2 py-2 text-sm font-semibold text-ink/70 underline underline-offset-2 hover:text-ink">
            Recite from here
          </button>
          {perAyah && <RepeatPassage surahId={surahId} ayahCount={ayahCount} current={verse} />}
        </div>
        <SaveSurah surahId={surahId} reciterId={reciterId} />
      </div>
    </div>
  );
}

/**
 * Keep this surah, in this Sheikh's voice, on the phone. A saved surah plays
 * with no network at all — useful on a weak connection, on the metro, or when
 * a child listens to the same surah every day. That is a hundred small files
 * for most Sheikhs and one long recording for a whole-surah one, so the button
 * counts files rather than verses.
 */
function SaveSurah({ surahId, reciterId }: { surahId: number; reciterId: string }) {
  const [saved, setSaved] = useState<{ done: number; total: number } | null>(null);
  const [progress, setProgress] = useState<SaveProgress | null>(null);
  const [refused, setRefused] = useState(false);
  const abort = useRef<AbortController | null>(null);

  const refresh = useCallback(() => {
    let cancelled = false;
    void savedFiles(surahId, reciterId).then((s) => !cancelled && setSaved(s));
    return () => {
      cancelled = true;
    };
  }, [surahId, reciterId]);

  useEffect(() => refresh(), [refresh]);

  useEffect(() => {
    return () => abort.current?.abort();
  }, []);

  if (!audioCacheSupported()) return null;
  // Still counting, or there is nothing to save (this Sheikh's recording of this
  // surah could not be located).
  if (!saved || saved.total === 0) return null;

  const done = saved.done >= saved.total;

  const start = () => {
    const controller = new AbortController();
    abort.current = controller;
    setRefused(false);
    setProgress({ done: 0, total: saved.total });
    void saveSurah(surahId, reciterId, setProgress, controller.signal)
      .then((n) => setRefused(n === 0 && !controller.signal.aborted))
      .finally(() => {
        abort.current = null;
        setProgress(null);
        refresh();
      });
  };

  const remove = () => {
    void forgetSurah(surahId, reciterId).then(refresh);
  };

  if (progress) {
    // One long file gives no honest percentage — only a spinner.
    const pct = progress.total > 1 ? `${Math.round((progress.done / progress.total) * 100)}%` : "";
    return (
      <div className="mt-2 flex items-center justify-center gap-2 text-sm font-semibold text-ink/70">
        <span className="h-4 w-4 animate-spin rounded-full border border-emerald-bright border-t-transparent" />
        Saving to this device… {pct}
        <button onClick={() => abort.current?.abort()} className="underline underline-offset-2 hover:text-ink">
          Stop
        </button>
      </div>
    );
  }

  return (
    <div className="mt-2 text-center text-sm font-semibold text-ink/70">
      {done ? (
        <>
          <span className="text-emerald-bright">✓ Saved on this device</span>{" "}
          <button onClick={remove} className="underline underline-offset-2 hover:text-ink">
            Remove
          </button>
        </>
      ) : refused ? (
        <span>This recording can only be streamed — it cannot be saved for offline use.</span>
      ) : (
        <button onClick={start} className="underline underline-offset-2 hover:text-ink">
          Save this surah to listen without internet
        </button>
      )}
    </div>
  );
}

/**
 * "Read this part again": pick the verses and how many times, and the Sheikh
 * reads just that stretch, then carries on. One verse = from and to the same.
 */
function RepeatPassage({ surahId, ayahCount, current }: { surahId: number; ayahCount: number; current: number }) {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(current);
  const [to, setTo] = useState(current);
  const [times, setTimes] = useState<number | null>(3);
  useEffect(() => {
    if (!open) {
      setFrom(current);
      setTo(current);
    }
  }, [current, open]);
  const verses = Array.from({ length: ayahCount }, (_, i) => i + 1);
  if (!open) {
    return (
      <button onClick={() => setOpen(true)} className="-my-2 py-2 text-sm font-semibold text-ink/70 underline underline-offset-2 hover:text-ink">
        Repeat a passage…
      </button>
    );
  }
  const sel = "rounded-lg border border-ink/15 bg-surface px-2 py-1 text-sm font-semibold text-ink";
  return (
    <div className="flex flex-wrap items-center justify-center gap-2 text-sm font-semibold text-ink/70">
      <span>Verses</span>
      <select aria-label="From verse" className={sel} value={from} onChange={(e) => setFrom(Number(e.target.value))}>
        {verses.map((v) => (
          <option key={v} value={v}>
            {v}
          </option>
        ))}
      </select>
      <span>to</span>
      <select aria-label="To verse" className={sel} value={to} onChange={(e) => setTo(Number(e.target.value))}>
        {verses.map((v) => (
          <option key={v} value={v}>
            {v}
          </option>
        ))}
      </select>
      <select aria-label="How many times" className={sel} value={times ?? 0} onChange={(e) => setTimes(Number(e.target.value) || null)}>
        {[1, 3, 5, 7, 0].map((n) => (
          <option key={n} value={n}>
            {n === 0 ? "until I stop" : `${n}×`}
          </option>
        ))}
      </select>
      <button
        onClick={() => {
          repeatRange({ surah: surahId, verse: Math.min(from, to) }, { surah: surahId, verse: Math.max(from, to) }, times);
          setOpen(false);
        }}
        className="rounded-full bg-emerald px-3 py-1 text-white"
      >
        Play
      </button>
      <button onClick={() => setOpen(false)} className="px-1 text-ink/70 hover:text-ink">
        Cancel
      </button>
    </div>
  );
}

