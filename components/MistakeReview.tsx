"use client";

import { useEffect, useRef, useState } from "react";
import { ayahAudioUrl } from "@/lib/audio-quran";
import { useReciter } from "@/lib/reciter-store";
import type { TimeRange } from "@/lib/review";
import { loadTimings, type SurahTimings } from "@/lib/quran/timings";

export interface Mistake {
  refIndex: number;
  /** Correct word, full Uthmani spelling. */
  uthmani: string;
  translit?: string;
  /** What the reciter said (Arabic), or null if skipped. */
  heard: string | null;
  verse: number;
  /** Position of the word inside its verse (for the qari's word clip). */
  indexInAyah?: number;
  skipped: boolean;
  /** Letters right, a vowel wrong: the vowel heard and the one the text has. */
  vowel?: { want: "a" | "u" | "i"; heard: "a" | "u" | "i" };
  /** Where in the recording the reciter said it (High-accuracy mode only). */
  time?: TimeRange;
}

const VOWEL_NAME = { a: "fatha", u: "damma", i: "kasra" } as const;

// Only one thing plays at a time across the whole review.
let current: HTMLAudioElement | null = null;
function stopCurrent() {
  if (current) {
    current.pause();
    current.onpause = null;
    current.ontimeupdate = null;
    current = null;
  }
}

function once(a: HTMLAudioElement, ev: string, timeoutMs = 3000): Promise<void> {
  return new Promise((resolve) => {
    const t = setTimeout(resolve, timeoutMs);
    a.addEventListener(
      ev,
      () => {
        clearTimeout(t);
        resolve();
      },
      { once: true },
    );
  });
}

/**
 * Seek reliably before playing a clip. Safari/iOS silently DROPS a currentTime
 * set before metadata has loaded, so playback would start at 0:00 — a completely
 * different part of the recording. We wait for metadata first.
 *
 * We deliberately do NOT probe the recording's total duration. MediaRecorder
 * blobs (especially on iOS) frequently report duration=Infinity because their
 * container is written without a duration box, and the old workaround — setting
 * currentTime to a huge sentinel to force the browser to resolve it — can crash
 * mobile Safari's media pipeline. Clip playback never needs the total duration:
 * it only seeks to `from` and stops at `to` via a timeupdate handler, so the
 * probe was both unnecessary and dangerous.
 */
async function seekTo(a: HTMLAudioElement, from: number): Promise<void> {
  if (a.readyState < 1) {
    a.load();
    await once(a, "loadedmetadata");
  }
  try {
    a.currentTime = from;
  } catch {
    // Some blobs reject a seek until more is buffered; play from where it can
    // rather than throwing out of the handler.
  }
  await once(a, "seeked");
}

/** Prominent, always-available playback of the reciter's own recording. Shown in
 *  the results header so it's findable even when there were no mistakes. */
export function HearYourselfButton({ recordingUrl }: { recordingUrl?: string }) {
  const [playing, setPlaying] = useState(false);
  useEffect(() => () => stopCurrent(), []);
  if (!recordingUrl) return null;

  const toggle = () => {
    if (playing) {
      stopCurrent();
      setPlaying(false);
      return;
    }
    stopCurrent();
    const a = new Audio(recordingUrl);
    a.onended = () => setPlaying(false);
    a.onpause = () => setPlaying(false);
    a.onerror = () => setPlaying(false);
    current = a;
    setPlaying(true);
    void a.play().catch(() => setPlaying(false));
  };

  return (
    <button
      onClick={toggle}
      className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold ring-1 transition ${
        playing ? "bg-ink text-surface ring-ink" : "bg-surface-2 text-ink/80 ring-ink/20 hover:bg-ink/5"
      }`}
    >
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden>
        {playing ? <rect x="6" y="5" width="12" height="14" rx="1" /> : <path d="M8 5v14l11-7z" />}
      </svg>
      Hear yourself
    </button>
  );
}

export default function MistakeReview({
  mistakes,
  surahNumber,
  recordingUrl,
}: {
  mistakes: Mistake[];
  surahNumber: number;
  recordingUrl?: string;
}) {
  const { reciterId } = useReciter();
  const [timings, setTimings] = useState<SurahTimings | null>(null);
  useEffect(() => () => stopCurrent(), []);
  // Word-level times inside the qari's recording (when this Sheikh has them),
  // so "Correct" can play just the word instead of the whole verse.
  useEffect(() => {
    let cancelled = false;
    void loadTimings(reciterId, surahNumber).then((t) => !cancelled && setTimings(t));
    return () => {
      cancelled = true;
    };
  }, [reciterId, surahNumber]);
  if (mistakes.length === 0) return null;

  const hasYou = mistakes.some((m) => m.time);
  const hasWordClips = !!timings;

  return (
    <div className="mt-5 rounded-xl border border-ink/10 bg-surface p-4">
      <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-ink/70">
        Review your mistakes ({mistakes.length})
      </p>
      <ul className="space-y-2.5">
        {mistakes.map((m) => (
          <MistakeRow key={m.refIndex} m={m} surahNumber={surahNumber} recordingUrl={recordingUrl} />
        ))}
      </ul>
      <p className="mt-3 text-xs text-ink/70">
        Tap <strong>Correct</strong> to hear the qari say {hasWordClips ? "just that word" : "that whole verse"}
        {hasWordClips ? (
          <>
            , <strong>Verse</strong> for the whole verse
          </>
        ) : null}
        {hasYou ? (
          <>
            {" "}and <strong>You</strong> to hear yourself say just that word
          </>
        ) : (
          " (recite this surah again and you'll be able to hear yourself here too)"
        )}{" "}
        — compare and recite it again. Skipped words were never spoken, so there is nothing of you
        to replay for them.
      </p>
    </div>
  );
}

function MistakeRow({
  m,
  surahNumber,
  recordingUrl,
}: {
  m: Mistake;
  surahNumber: number;
  recordingUrl?: string;
}) {
  return (
    <li className="flex items-center justify-between gap-3 rounded-lg bg-surface-2 px-3 py-2 ring-1 ring-ink/5">
      <div className="min-w-0">
        <div className="ayah text-2xl leading-tight text-ink" dir="rtl">
          {m.uthmani}
        </div>
        <div className="text-xs text-ink/70">
          {m.skipped ? (
            <span className="text-ink/70">skipped</span>
          ) : m.vowel ? (
            <>
              <span className="font-semibold text-amber-600">wrong vowel</span>: you said{" "}
              <span className="font-arabic text-ink/70" dir="rtl">{m.heard}</span> ({VOWEL_NAME[m.vowel.heard]}, the text has{" "}
              {VOWEL_NAME[m.vowel.want]})
            </>
          ) : (
            <>
              you said <span className="font-arabic text-ink/70" dir="rtl">{m.heard}</span>
            </>
          )}
          {m.translit ? ` · ${m.translit}` : ""}
          {` · verse ${m.verse}`}
        </div>
      </div>
      <HearChips surah={surahNumber} verse={m.verse} indexInAyah={m.indexInAyah} recordingUrl={recordingUrl} time={m.time} />
    </li>
  );
}

/**
 * The right reading and yours, side by side, for one word: "Correct" is the
 * Sheikh saying just that word (or the verse, when there are no word times),
 * "You" is your own voice at that word in the recording where you made the
 * mistake, and "Verse" is the Sheikh's whole verse. The recording is a URL, or
 * a stored blob that is opened only when played.
 */
export function HearChips({
  surah,
  verse,
  indexInAyah,
  recordingUrl,
  recording,
  time,
}: {
  surah: number;
  verse: number;
  indexInAyah?: number;
  recordingUrl?: string;
  recording?: Blob;
  time?: TimeRange;
}) {
  const { reciterId } = useReciter();
  const [timings, setTimings] = useState<SurahTimings | null>(null);
  const [playing, setPlaying] = useState<"you" | "correct" | "verse" | null>(null);
  const localRef = useRef<HTMLAudioElement | null>(null);
  const ownUrl = useRef<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    void loadTimings(reciterId, surah).then((t) => !cancelled && setTimings(t));
    return () => {
      cancelled = true;
    };
  }, [reciterId, surah]);
  useEffect(
    () => () => {
      if (ownUrl.current) URL.revokeObjectURL(ownUrl.current);
    },
    [],
  );
  const wordTime = timings && indexInAyah !== undefined ? timings[String(verse)]?.[indexInAyah] : undefined;
  const hasRecording = !!(recordingUrl || recording);

  /** Play [from, to] seconds of a source, stopping at `to`. */
  const playSlice = (a: HTMLAudioElement, from: number, to: number, which: "you" | "correct") => {
    current = a;
    setPlaying(which);
    a.onerror = () => setPlaying(null);
    void (async () => {
      try {
        await seekTo(a, from);
        if (current !== a) return; // another clip was started meanwhile
        a.ontimeupdate = () => {
          if (a.currentTime >= to) a.pause();
        };
        a.onpause = () => setPlaying(null);
        a.onended = () => setPlaying(null);
        await a.play();
      } catch {
        setPlaying(null);
      }
    })();
  };

  const playYou = () => {
    if (!hasRecording || !time) return;
    if (playing === "you") {
      stopCurrent();
      setPlaying(null);
      return;
    }
    stopCurrent();
    if (!recordingUrl && recording && !ownUrl.current) ownUrl.current = URL.createObjectURL(recording);
    const src = recordingUrl ?? ownUrl.current!;
    const a = localRef.current ?? new Audio(src);
    localRef.current = a;
    // Pad the window a little — word timestamps drift, so a slightly wider
    // slice reliably contains the whole word.
    const PAD = 0.15;
    playSlice(a, Math.max(0, time.start - PAD), time.end + PAD, "you");
  };

  const playVerse = () => {
    if (playing === "verse") {
      stopCurrent();
      setPlaying(null);
      return;
    }
    stopCurrent();
    const a = new Audio(ayahAudioUrl(surah, verse, reciterId));
    a.onended = () => setPlaying(null);
    a.onpause = () => setPlaying(null);
    a.onerror = () => setPlaying(null);
    current = a;
    setPlaying("verse");
    void a.play().catch(() => setPlaying(null));
  };

  // Just this word in the qari's voice (word timings from quran-align), so the
  // comparison with "You" is one word against one word.
  const playCorrect = () => {
    if (!wordTime) return playVerse();
    if (playing === "correct") {
      stopCurrent();
      setPlaying(null);
      return;
    }
    stopCurrent();
    const PAD = 0.12;
    playSlice(new Audio(ayahAudioUrl(surah, verse, reciterId)), Math.max(0, wordTime[0] / 1000 - PAD), wordTime[1] / 1000 + PAD, "correct");
  };

  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <AudioChip label="Correct" active={playing === "correct" || (!wordTime && playing === "verse")} tone="emerald" onClick={playCorrect} />
      {hasRecording &&
        (time ? (
          <AudioChip label="You" active={playing === "you"} tone="ink" onClick={playYou} />
        ) : (
          <span className="text-[10px] text-ink/35" title="This word isn't in the recording of that recitation">
            no clip
          </span>
        ))}
      {wordTime && <AudioChip label="Verse" active={playing === "verse"} tone="emerald" onClick={playVerse} />}
    </div>
  );
}

function AudioChip({
  label,
  active,
  tone,
  onClick,
}: {
  label: string;
  active: boolean;
  tone: "ink" | "emerald";
  onClick: () => void;
}) {
  const base = tone === "emerald" ? "text-emerald-bright ring-emerald-bright/40" : "text-ink/75 ring-ink/20";
  const on = tone === "emerald" ? "bg-emerald text-white ring-emerald" : "bg-ink text-surface ring-ink";
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 transition ${
        active ? on : base
      }`}
    >
      <svg viewBox="0 0 24 24" className="h-3 w-3" fill="currentColor" aria-hidden>
        {active ? <rect x="6" y="5" width="12" height="14" rx="1" /> : <path d="M8 5v14l11-7z" />}
      </svg>
      {label}
    </button>
  );
}
