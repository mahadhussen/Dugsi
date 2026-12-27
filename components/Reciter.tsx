"use client";

// Recite: the reciter reads aloud, Dugsi follows word by word and judges.
//
// This file is the flow (when and why). How the listening works lives in
// lib/listen/recite-engine.ts; what is true about each word lives in the pure
// follower (lib/follow). Live marks come from the follower as pieces are
// decoded; the verdict is ready the moment the last piece is, with no second
// pass over the recording.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import SurahView, { isMaskedSlot } from "./SurahView";
import { isSpeechSupported } from "@/lib/speech/recognizer";
import type { WordStatus } from "@/lib/align";
import type { ViewStatus } from "./WordSpan";
import { type Ayah, flattenAyat } from "@/lib/quran/types";
import { useSettings } from "@/lib/settings";
import { useAuth } from "@/lib/supabase/AuthProvider";
import { loadFurthest, saveFurthest, logSession } from "@/lib/supabase/progress";
import { clipForMistake } from "@/lib/review";
import { saveRecording } from "@/lib/recordings";
import {
  checkForPriorCrash,
  whisperDisabledByCrashes,
  markWhisperRunning,
  markWhisperFinished,
  clearCrashBreadcrumb,
  reEnableWhisper,
  isHandheld,
  VOWELS_CRASHED_KEY,
  vowelsOnPhone,
  retryVowelsOnPhone,
  crashedOnPhone,
  retryOnPhone,
  triedOnPhone,
} from "@/lib/crashGuard";
import { buildRef } from "@/lib/follow/text";
import { normalizeWord } from "@/lib/arabic";
import { applyPiece, createFollower, liveCursor } from "@/lib/follow/follower";
import { liveMarks, verdictOf, type Verdict } from "@/lib/follow/verdict";
import { ReciteEngine, type EngineSnapshot, type Hesitation } from "@/lib/listen/recite-engine";
import { asr } from "@/lib/listen/asr";
import { ASR_MODEL } from "@/lib/listen/model";
import { vowels } from "@/lib/listen/vowels";
import { vowelResultLine, vowelStatusLine, type VowelDevice } from "@/lib/listen/vowel-note";
import { loadCtcText } from "@/lib/quran/ctc-text";
import { loadSoundWords } from "@/lib/quran/phonetic";
import { TAJWEED_MODEL, tajweedEar } from "@/lib/listen/tajweed-model";
import { onWords, type TajweedReport } from "@/lib/tajweed/piece";
import { tajweedLine, type TajweedMissed } from "@/lib/tajweed/remark";
import type { SoundWord } from "@/lib/tajweed/sound-text";
import { pause as pauseListening } from "@/lib/listen-engine";
import { getReaderPosition } from "@/lib/reader-store";
import { setReading } from "@/lib/reading-store";
import { stopVerse } from "@/lib/verse-player";
import { NavIcon, type IconName } from "./BottomNav";
import MistakeReview, { HearYourselfButton, type Mistake } from "./MistakeReview";
import TajweedReview, { type TajweedNote } from "./TajweedReview";

type Phase = "idle" | "recording" | "processing" | "done" | "error" | "unsupported";

const AUTO_STOP_MS = 6000;

function MicIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <path d="M12 15a3 3 0 0 0 3-3V7a3 3 0 1 0-6 0v5a3 3 0 0 0 3 3Z" fill="currentColor" />
      <path d="M19 11a7 7 0 0 1-14 0M12 18v3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export default function Reciter({
  ayat,
  surahNumber,
  trackProgress = false,
  wordOffset = 0,
  onRecordingChange,
}: {
  ayat: Ayah[];
  surahNumber: number;
  trackProgress?: boolean;
  /** Index in the whole surah of the first word shown (a practice range starts
   *  mid-surah). Everything saved is keyed on the whole surah, so history,
   *  weak spots and recordings stay right whichever range was practised. */
  wordOffset?: number;
  /** Told when the microphone is on, so nothing else opens or plays over it. */
  onRecordingChange?: (on: boolean) => void;
}) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const settings = useSettings();
  const [phase, setPhase] = useState<Phase>("idle");
  const busy = phase === "recording" || phase === "processing";
  useEffect(() => {
    onRecordingChange?.(busy);
    return () => onRecordingChange?.(false);
  }, [busy, onRecordingChange]);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Verdict | null>(null);
  const [vowelDevice, setVowelDevice] = useState<VowelDevice>(null);
  const [snap, setSnap] = useState<EngineSnapshot | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [hesitations, setHesitations] = useState<Hesitation[]>([]);
  const [recordingUrl, setRecordingUrl] = useState<string | null>(null);
  const [hifz, setHifz] = useState(0); // 0 = off, 1 some, 2 most, 3 all
  // The dock's options (hide words, the live line, what is listening) open
  // on request; the page itself stays free while reciting.
  const [dockOpen, setDockOpen] = useState(false);
  const [engineTick, setEngineTick] = useState(0);
  const engineRef = useRef<ReciteEngine | null>(null);
  const loggedRef = useRef(false);
  const secondsRef = useRef(0);
  /** The take saved for this recitation, linked from its session. */
  const takeRef = useRef<number | null>(null);
  const [startedAt, setStartedAt] = useState(1); // the verse the latest attempt began at
  /** Drop an attempt in flight; it is not a crash, so its breadcrumb goes too. */
  const cancelEngine = useCallback(() => {
    if (engineRef.current) {
      engineRef.current.cancel();
      markWhisperFinished();
    }
  }, []);

  // Memorisation: hidden words the reader opened (tap or Peek), and how often.
  const [revealed, setRevealed] = useState<Set<number>>(() => new Set());
  const peeksRef = useRef(0);
  const reveal = useCallback((refIndex: number) => {
    setRevealed((prev) => {
      if (prev.has(refIndex)) return prev;
      const next = new Set(prev);
      next.add(refIndex);
      return next;
    });
  }, []);
  useEffect(() => {
    setRevealed(new Set());
    peeksRef.current = 0;
  }, [ayat, hifz]);

  const flatWords = useMemo(() => flattenAyat(ayat), [ayat]);
  const ref = useMemo(() => buildRef(ayat), [ayat]);
  const textWords = useMemo(() => flatWords.map((f) => f.word), [flatWords]);

  const clearRecording = useCallback(() => {
    setRecordingUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  }, []);

  useEffect(() => {
    checkForPriorCrash(); // a past model run that killed the page is counted
    const canListen = typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
    if (!canListen && !isSpeechSupported()) setPhase("unsupported");
    // A deliberate close or backgrounding is not a crash.
    const onLeave = () => clearCrashBreadcrumb();
    const onHide = () => document.visibilityState === "hidden" && clearCrashBreadcrumb();
    window.addEventListener("pagehide", onLeave);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", onLeave);
      document.removeEventListener("visibilitychange", onHide);
      cancelEngine();
    };
  }, [cancelEngine]);

  // Start fetching the model as soon as reciting is on screen, so the first
  // verse is judged by it rather than waiting for a 67 MB download.
  // iPhone without WebGPU runs the model on the CPU in a tab with a tight memory
  // limit — the old model memory-killed it there — so it stays with the browser.
  // iPhone with WebGPU runs it, but every browser there shares one tight
  // memory limit per tab and reloads the page when it is passed: the model is
  // loaded only when the mic is tapped and let go when reciting closes
  // (another surah, Listen, another page), never left resident.
  const [iosNoGpu, setIosNoGpu] = useState(false);
  const [iosLean, setIosLean] = useState(false);
  useEffect(() => {
    const ua = navigator.userAgent || "";
    const ios = /iP(hone|ad|od)/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
    setIosNoGpu(ios && !("gpu" in navigator));
    setIosLean(ios && "gpu" in navigator);
    if (!ios) return;
    return () => {
      asr.unload();
      vowels.unload();
      tajweedEar.unload();
      markWhisperFinished();
    };
  }, []);
  const modelAllowed = settings.quranModel && !whisperDisabledByCrashes() && !iosNoGpu;
  // The vowel model (241 MB) judges vowels on a computer. A phone keeps the
  // listening model's vowels until the bigger model is proven there: a phone
  // tab is killed, page reloaded, when it holds too much (WORKLOG round 6).
  // To try it on a phone: open the page once with ?vowels=on (?vowels=off
  // undoes it); there, as with the listening model, it is loaded at the tap.
  const [vowelWordsBySurah, setVowelWordsBySurah] = useState<{ surah: number; verses: string[][] } | null>(null);
  const [vowelsAllowed, setVowelsAllowed] = useState(false);
  const [vowelsEager, setVowelsEager] = useState(false);
  const [vowelsCrashed, setVowelsCrashed] = useState(false);
  useEffect(() => {
    const saveData = (navigator as unknown as { connection?: { saveData?: boolean } }).connection?.saveData;
    const phone = isHandheld();
    setVowelsAllowed(modelAllowed && (!phone || vowelsOnPhone()) && !saveData && vowels.supported());
    setVowelsEager(!phone);
    try {
      setVowelsCrashed(phone && !!localStorage.getItem(VOWELS_CRASHED_KEY));
    } catch {
      /* no storage */
    }
  }, [modelAllowed]);
  useEffect(() => {
    if (!vowelsAllowed) return;
    let cancelled = false;
    void loadCtcText(surahNumber).then((verses) => !cancelled && setVowelWordsBySurah({ surah: surahNumber, verses }));
    // Fetch the model while reciting is on screen, as with the listening
    // model; on a phone only at the tap (the engine loads it then).
    if (vowelsEager && vowels.status === "idle") void vowels.load();
    return () => {
      cancelled = true;
    };
  }, [vowelsAllowed, vowelsEager, surahNumber]);
  const vowelWords = useMemo(
    () =>
      vowelsAllowed && vowelWordsBySurah?.surah === surahNumber
        ? ayat.flatMap((a) => vowelWordsBySurah.verses[a.number - 1] ?? a.words.map(() => ""))
        : undefined,
    [vowelsAllowed, vowelWordsBySurah, surahNumber, ayat],
  );
  // The tajweed ear (26 MB) listens after the others. On a phone it is tried
  // by hand first, as the vowel model is: ?tajweed=on.
  const [ear, setEar] = useState<{ allowed: boolean; eager: boolean; crashed: boolean; missed: TajweedMissed | null }>({ allowed: false, eager: false, crashed: false, missed: null });
  useEffect(() => {
    const saveData = (navigator as unknown as { connection?: { saveData?: boolean } }).connection?.saveData;
    const phone = isHandheld();
    const wanted = settings.checkTajweed && (!phone || triedOnPhone("tajweed"));
    // Wanted, but it will not run: the result says why.
    const missed = !wanted ? null : !settings.quranModel ? "off" : !modelAllowed ? "browser" : saveData ? "saver" : !tajweedEar.supported() ? "failed" : null;
    setEar({ allowed: wanted && !missed, eager: !phone, crashed: phone && !wanted && crashedOnPhone("tajweed"), missed });
  }, [modelAllowed, settings.checkTajweed, settings.quranModel]);
  const [soundsBySurah, setSoundsBySurah] = useState<{ surah: number; from: number; words: (SoundWord | null)[] } | null>(null);
  useEffect(() => {
    if (!ear.allowed || ayat.length === 0) return;
    let cancelled = false;
    loadSoundWords(surahNumber, ayat).then(
      (words) => !cancelled && setSoundsBySurah({ surah: surahNumber, from: ayat[0].number, words }),
      () => {}, // offline: recited without the ear, and the result says so
    );
    if (ear.eager && tajweedEar.status === "idle") void tajweedEar.load();
    return () => {
      cancelled = true;
    };
  }, [ear, surahNumber, ayat]);
  const sounds =
    ear.allowed && soundsBySurah?.surah === surahNumber && soundsBySurah.from === ayat[0]?.number && soundsBySurah.words.length === flatWords.length
      ? soundsBySurah.words
      : undefined;
  const [earModel, setEarModel] = useState({ status: tajweedEar.status, percent: tajweedEar.percent });
  useEffect(() => tajweedEar.subscribe(() => setEarModel({ status: tajweedEar.status, percent: tajweedEar.percent })), []);
  const [tajweed, setTajweed] = useState<{ report: TajweedReport | null; missed: TajweedMissed | null } | null>(null);
  useEffect(() => {
    // On a "save data" connection, wait until the mic is actually tapped.
    const saveData = (navigator as unknown as { connection?: { saveData?: boolean } }).connection?.saveData;
    if (modelAllowed && !iosLean && !saveData && asr.status === "idle") {
      // Loading the model is where a phone runs out of memory, if anywhere:
      // leave a breadcrumb so a killed tab is counted (see crashGuard).
      markWhisperRunning();
      void asr.load().then(() => {
        if (!engineRef.current) markWhisperFinished();
      });
    }
  }, [modelAllowed, iosLean, engineTick]);
  const [model, setModel] = useState({ status: asr.status, percent: asr.percent, device: asr.device });
  useEffect(() => asr.subscribe(() => setModel({ status: asr.status, percent: asr.percent, device: asr.device })), []);
  const [vowelModel, setVowelModel] = useState({ status: vowels.status, percent: vowels.percent, device: vowels.device });
  useEffect(() => vowels.subscribe(() => setVowelModel({ status: vowels.status, percent: vowels.percent, device: vowels.device })), []);

  // A new surah or range: drop any attempt in flight and its result.
  useEffect(() => {
    cancelEngine();
    engineRef.current = null;
    setFeedback(null);
    setSnap(null);
    setError(null);
    setHesitations([]);
    clearRecording();
    setPhase((p) => (p === "unsupported" ? p : "idle"));
  }, [ayat, clearRecording, cancelEngine]);

  const stop = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine) return;
    setPhase("processing");
    setProgress("Checking the last verse…");
    const result = await engine.stop((waiting) =>
      setProgress(waiting > 1 ? `Checking the last ${waiting} pieces…` : "Checking the last verse…"),
    );
    markWhisperFinished();
    setProgress(null);
    if (engineRef.current !== engine || !result) return;
    secondsRef.current = Math.round(result.seconds);
    setHesitations(result.hesitations);
    if (result.recording && result.recording.size > 0) {
      setRecordingUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(result.recording!);
      });
      // Clip times keyed on the whole surah (the history review uses those).
      const clips: Record<number, { start: number; end: number }> = {};
      for (const k in result.verdict.clips) clips[Number(k) + wordOffset] = result.verdict.clips[k];
      const at = Date.now();
      takeRef.current = at;
      void saveRecording(surahNumber, result.recording, clips, at);
    }
    const heardSomething = result.verdict.alignment.words.length > 0 || result.verdict.transcript.trim().length > 0;
    if (!heardSomething) {
      setError(
        result.modelPending
          ? `The Quran listening model is still downloading (${asr.percent}%). Please recite again in a moment — it only downloads once.`
          : "We couldn't hear any recitation. Please try again a little closer to the microphone.",
      );
      setPhase("error");
      return;
    }
    setVowelDevice(result.vowelDevice);
    // Allowed but not given to the engine: this surah's sounds were not here.
    setTajweed({ report: result.tajweed, missed: ear.allowed ? result.tajweedMissed ?? "sounds" : ear.missed });
    setFeedback(result.verdict);
    setPhase("done");
  }, [surahNumber, wordOffset, ear.allowed, ear.missed]);
  const stopRef = useRef(stop);
  stopRef.current = stop;

  const start = async () => {
    // The Sheikh must not be playing into the microphone: the model would hear
    // him, not the reciter.
    pauseListening();
    stopVerse();
    cancelEngine();
    setError(null);
    setFeedback(null);
    setHesitations([]);
    setRevealed(new Set());
    peeksRef.current = 0;
    loggedRef.current = false;
    takeRef.current = null;
    litSteps.current.clear();
    clearRecording();
    const range = { start: 0, end: ref.norm.length };
    // Start following where the reader is, as the top bar says.
    const here = getReaderPosition();
    const fromVerse = here.surah === surahNumber && ref.verseFirst.has(here.verse) ? here.verse : ayat[0].number;
    setStartedAt(fromVerse);
    const engine = new ReciteEngine({
      ref,
      range,
      from: ref.verseFirst.get(fromVerse),
      useModel: modelAllowed,
      vowelWords,
      tajweed: sounds && { sounds, munfasil: settings.munfasil },
      autoStopMs: settings.autoStop ? AUTO_STOP_MS : null,
      onUpdate: (s) => {
        if (engineRef.current === engine) setSnap(s);
      },
      onAutoStop: () => void stopRef.current(),
    });
    engineRef.current = engine;
    // Dev-only handle for inspecting a live attempt from the console.
    if (process.env.NODE_ENV !== "production") (window as unknown as { __dugsiEngine?: ReciteEngine }).__dugsiEngine = engine;
    if (modelAllowed) markWhisperRunning();
    setPhase("recording");
    const ok = await engine.start();
    const why = engine.snapshot().error;
    if (!ok && engineRef.current === engine && why) {
      markWhisperFinished();
      setError(
        why === "mic-denied"
          ? "Microphone access was denied. Please allow the mic and try again."
          : "The microphone could not be started in this browser. Try reloading the page, or another browser.",
      );
      setPhase("error");
    }
  };

  // Resume point (from the account or this device).
  const [furthest, setFurthest] = useState({ surah: 0, verse: 0 });
  const initialTopVerse = trackProgress && furthest.surah === surahNumber ? furthest.verse : 0;
  useEffect(() => {
    if (!trackProgress) return;
    let cancelled = false;
    loadFurthest(userId, surahNumber).then((verse) => !cancelled && setFurthest({ surah: surahNumber, verse }));
    return () => {
      cancelled = true;
    };
  }, [trackProgress, surahNumber, userId]);
  const handleTopVerseChange = useCallback(
    (verse: number) => {
      if (trackProgress) saveFurthest(userId, surahNumber, verse);
    },
    [trackProgress, userId, surahNumber],
  );

  // Live picture while reciting.
  const recording = phase === "recording";
  const follow = snap?.follow ?? null;
  const livePointer = follow ? liveCursor(follow) : 0;
  // Words the reader has passed but no piece has judged yet glow green while
  // they read — each one a step after the one before, so the green flows
  // with the voice instead of jumping. Once judged they settle: green, or
  // gold / grey. A word keeps the step it was first lit with.
  const litSteps = useRef(new Map<number, number>());
  const liveStatuses = useMemo<Record<number, ViewStatus>>(() => {
    if (!follow) return {};
    const marks = liveMarks(follow);
    const out: Record<number, ViewStatus> = {};
    for (const k in marks) {
      if (settings.liveMistakes || marks[k] === "correct" || marks[k] === "close") out[k] = marks[k];
    }
    const lit = litSteps.current;
    let fresh = 0;
    for (let k = follow.cursor; k < livePointer; k++) {
      if (out[k] || marks[k]) continue;
      if (!lit.has(k)) lit.set(k, Math.min(7, fresh++));
      out[k] = `reading${lit.get(k)!}` as ViewStatus;
    }
    return out;
  }, [follow, livePointer, settings.liveMistakes]);

  // Reading position follows the reciter on long surahs.
  useEffect(() => {
    if (!recording || !trackProgress || !follow) return;
    const verse = flatWords[Math.min(flatWords.length - 1, follow.cursor)]?.ayah;
    if (verse) saveFurthest(userId, surahNumber, verse);
  }, [recording, trackProgress, follow, flatWords, userId, surahNumber]);

  // QA: `?demo=result` renders a result from a canned recitation (a skipped
  // word every 7th, a wrong one every 11th, one letter dropped every 13th)
  // through the real follower.
  useEffect(() => {
    if (typeof window === "undefined" || phase !== "idle") return;
    if (new URLSearchParams(window.location.search).get("demo") !== "result") return;
    let s = createFollower(ref);
    ayat.forEach((a, vi) => {
      const slip = (w: string) => {
        const n = normalizeWord(w);
        return n.length > 3 ? n.slice(0, 1) + n.slice(2) : w;
      };
      const words = a.words
        .map((w) => w.uthmani)
        .filter((_, i) => (vi * 3 + i) % 7 !== 3)
        .map((w, i) => ((vi + i) % 11 === 5 ? "كتاب" : (vi + i) % 13 === 8 ? slip(w) : w));
      s = applyPiece(s, { id: vi, t0: vi * 4, t1: vi * 4 + 3.5, text: words.join(" "), source: "browser" });
    });
    setFeedback(verdictOf(s, { engine: "demo" }));
    setPhase("done");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ayat]);

  const reset = () => {
    setFeedback(null);
    setError(null);
    clearRecording();
    setPhase("idle");
  };

  const scored = !!feedback && feedback.reliable;
  const statuses = useMemo<Record<number, WordStatus> | undefined>(
    () => (feedback ? Object.fromEntries(feedback.alignment.words.map((w) => [w.refIndex, w.status])) : undefined),
    [feedback],
  );
  // Only beside a verdict that is shown, and never on a word called wrong or
  // skipped: that comes first.
  const { tajweedNotes, tajweedSays } = useMemo<{ tajweedNotes: TajweedNote[]; tajweedSays: string | null }>(() => {
    if (!feedback?.reliable || !tajweed) return { tajweedNotes: [], tajweedSays: null };
    const said = new Set(feedback.alignment.words.filter((w) => w.status === "correct" || w.status === "close").map((w) => w.refIndex));
    const report = tajweed.report && onWords(tajweed.report, said);
    return {
      tajweedSays: tajweedLine(report, tajweed.missed),
      tajweedNotes: (report?.remarks ?? []).map((r) => {
        const fw = flatWords[r.refIndex];
        return { refIndex: r.refIndex, rule: r.rule, counts: r.counts, uthmani: fw?.word.uthmani ?? "", verse: fw?.ayah ?? 1, indexInAyah: fw?.indexInAyah, time: feedback.clips[r.refIndex] };
      }),
    };
  }, [feedback, tajweed, flatWords]);
  const remarks = useMemo(() => (tajweedNotes.length ? new Set(tajweedNotes.map((n) => n.refIndex)) : undefined), [tajweedNotes]);

  // Per-mistake review: "You" replays the reciter's own word from the recording
  // (precise model times), "Correct" plays the qari.
  const mistakes = useMemo<Mistake[]>(() => {
    if (!feedback) return [];
    return feedback.mistakes
      .filter((m) => m.kind === "wrong" || m.kind === "skipped")
      .slice(0, 30)
      .map((m) => {
        const fw = flatWords[m.refIndex];
        const skipped = m.kind === "skipped";
        return {
          refIndex: m.refIndex,
          uthmani: fw?.word.uthmani ?? "",
          translit: fw?.word.translit,
          heard: m.heard,
          verse: fw?.ayah ?? 1,
          indexInAyah: fw?.indexInAyah,
          skipped,
          vowel: m.vowel ? { want: m.vowel.want, heard: m.vowel.heard } : undefined,
          time: clipForMistake(feedback.clips, m.refIndex, skipped),
        };
      });
  }, [feedback, flatWords]);

  // One saved session per finished, trustworthy recitation — for everyone.
  // (It used to need an account, so signed-out readers kept no history.)
  useEffect(() => {
    if (phase !== "done" || !feedback || !feedback.reliable || loggedRef.current) return;
    if (feedback.engine === "demo") return;
    loggedRef.current = true;
    const missed = feedback.mistakes
      .filter((m) => m.kind === "wrong" || m.kind === "skipped")
      .slice(0, 40)
      .map((m) => ({ i: m.refIndex + wordOffset, h: m.heard, t: m.kind === "wrong" ? ("w" as const) : ("s" as const) }));
    // Verses actually heard and judged: a verse we could not hear is not one
    // the reader recited cleanly, so it must not count as practice of it.
    const heardWords = new Map<number, { judged: number; total: number }>();
    for (const w of feedback.alignment.words) {
      const v = flatWords[w.refIndex]?.ayah;
      if (!v) continue;
      const e = heardWords.get(v) ?? { judged: 0, total: 0 };
      e.total++;
      if (w.status !== "unclear") e.judged++;
      heardWords.set(v, e);
    }
    const verseList = Array.from(heardWords.entries())
      .filter(([, e]) => e.judged === e.total)
      .map(([v]) => v)
      .sort((a, b) => a - b);
    const count = (st: WordStatus) => feedback.alignment.words.filter((w) => w.status === st).length;
    logSession(userId, {
      surah: surahNumber,
      score: feedback.score,
      correct: count("correct"),
      wrong: count("wrong"),
      missing: count("missing"),
      extra: feedback.extras.length,
      seconds: secondsRef.current,
      verses: verseList.length,
      from_verse: verseList.length ? Math.min(...verseList) : undefined,
      to_verse: verseList.length ? Math.max(...verseList) : undefined,
      peeks: peeksRef.current,
      hifz,
      hesitations: hesitations.length,
      mistakes: missed,
      hv: verseList,
      take: takeRef.current ?? undefined,
    });
  }, [phase, feedback, userId, surahNumber, flatWords, hifz, hesitations, wordOffset]);

  const showingLive = (phase === "recording" || phase === "processing") && !feedback;

  const liveCounts = useMemo(() => {
    const c = { correct: 0, missing: 0, wrong: 0 };
    for (const k in liveStatuses) {
      const st = liveStatuses[k];
      if (st === "correct" || st === "close") c.correct++;
      else if (st === "missing") c.missing++;
      else if (st === "wrong") c.wrong++;
    }
    return c;
  }, [liveStatuses]);

  // Memorisation peeking from where the reciter is.
  const nextHidden = (): number | null => {
    if (hifz <= 0) return null;
    const from = recording ? livePointer : 0;
    const visible = showingLive ? liveStatuses : scored ? statuses : undefined;
    for (let idx = from; idx < flatWords.length; idx++) {
      const st = visible?.[idx];
      if (st === "correct" || st === "close") continue;
      if (isMaskedSlot(idx, hifz) && !revealed.has(idx)) return idx;
    }
    return null;
  };
  const peekWord = () => {
    const idx = nextHidden();
    if (idx === null) return;
    peeksRef.current++;
    reveal(idx);
  };
  const peekVerse = () => {
    const idx = nextHidden();
    if (idx === null) return;
    peeksRef.current++;
    const verse = flatWords[idx].ayah;
    setRevealed((prev) => {
      const next = new Set(prev);
      flatWords.forEach((fw, i) => {
        if (fw.ayah === verse) next.add(i);
      });
      return next;
    });
  };

  const surahEl = useMemo(
    () => (
      <SurahView
        ayat={ayat}
        surahNumber={surahNumber}
        statuses={showingLive ? liveStatuses : scored ? statuses : undefined}
        remarks={remarks}
        activeIndex={recording ? livePointer : undefined}
        showTajweed={!showingLive && !scored && settings.showTajweed}
        maskLevel={hifz}
        initialTopVerse={initialTopVerse}
        resultFrom={phase === "done" && feedback ? startedAt : undefined}
        onTopVerseChange={handleTopVerseChange}
        revealed={revealed}
        onReveal={reveal}
        bookmarks
        showTranslation={settings.showTranslation}
        showTranslit={settings.showTranslit}
      />
    ),
    [
      revealed,
      reveal,
      settings.showTranslation,
      settings.showTranslit,
      settings.showTajweed,
      ayat,
      surahNumber,
      showingLive,
      liveStatuses,
      statuses,
      remarks,
      recording,
      livePointer,
      scored,
      hifz,
      initialTopVerse,
      handleTopVerseChange,
      phase,
      feedback,
      startedAt,
    ],
  );

  // Results appear above the page: bring them into view when they land. Not
  // smoothly: the long list measures itself on the way and stops the glide
  // halfway, with neither the result nor the verse on screen.
  const resultsRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (phase !== "done" || !feedback) return;
    let ticks = 0;
    let calm = 0;
    const show = () => {
      const el = resultsRef.current;
      const before = el?.getBoundingClientRect().top;
      el?.scrollIntoView({ behavior: "auto", block: "start" });
      calm = before !== undefined && Math.abs(el!.getBoundingClientRect().top - before) < 2 ? calm + 1 : 0;
      if (calm >= 5 || ++ticks > 40) end();
    };
    const timer = window.setInterval(show, 80);
    const hands = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
    const end = () => {
      window.clearInterval(timer);
      for (const e of hands) window.removeEventListener(e, end);
    };
    for (const e of hands) window.addEventListener(e, end, { passive: true });
    show();
    return end;
  }, [phase, feedback]);

  if (phase === "unsupported") {
    return (
      <div>
        <div className="rounded-2xl border border-amber-400/30 bg-amber-400/15 p-4 text-sm text-ink">
          Your browser can&apos;t use the microphone here. Open Dugsi in <strong>Chrome</strong> or <strong>Safari</strong>{" "}
          to recite — you can still read the surah below.
        </div>
        <div className="mt-4">
          <SurahView ayat={ayat} surahNumber={surahNumber} showTajweed />
        </div>
      </div>
    );
  }

  const seconds = Math.floor(snap?.seconds ?? 0);

  return (
    <div className="space-y-4">
      {error && <div className="animate-in rounded-2xl border-2 border-red-500/30 bg-red-500/10 p-4 text-base font-semibold text-ink">{error}</div>}

      {feedback && phase === "done" && (
        <div ref={resultsRef} data-results className="scroll-mt-20">
          <ResultsPanel
            feedback={feedback}
            onReset={reset}
            mistakes={mistakes}
            surahNumber={surahNumber}
            recordingUrl={recordingUrl ?? undefined}
            vowelDevice={vowelDevice}
            tajweedSays={tajweedSays}
            tajweedNotes={tajweedNotes}
            hesitations={hesitations.map((h) => ({
              ...h,
              word: flatWords[h.beforeRefIndex]?.word.uthmani ?? "",
              verse: flatWords[h.beforeRefIndex]?.ayah ?? 0,
            }))}
          />
        </div>
      )}

      {/* The mushaf page */}
      {surahEl}

      {/* Control dock — a small pill above the tab bar, so the page stays free
          while reciting; everything else opens from "more". */}
      <div className="pointer-events-none sticky bottom-[var(--dock)] z-30 flex flex-col items-center gap-2">
        {dockOpen && (
          <div className="card animate-in pointer-events-auto w-full max-w-xl p-3">
            {recording && (
              <div className="mb-2 px-1 text-center">
                <p className="ayah truncate text-2xl text-ink/80" dir="rtl">
                  {snap?.heard || "…"}
                </p>
                <LiveTally correct={liveCounts.correct} missing={liveCounts.missing} wrong={liveCounts.wrong} extra={snap?.extras ?? 0} detecting={settings.liveMistakes} />
              </div>
            )}
            <div className="flex items-center justify-between gap-3">
              <HifzToggle level={hifz} onSelect={setHifz} onPeekWord={peekWord} onPeekVerse={peekVerse} />
            </div>
            <EngineStatus
              model={model}
              vowelModel={vowelsAllowed ? vowelModel : null}
              vowelsCrashed={vowelsCrashed && !vowelsAllowed}
              onRetryVowels={() => {
                retryVowelsOnPhone();
                setVowelsCrashed(false);
                setVowelsAllowed(modelAllowed && vowels.supported());
              }}
              ear={ear.allowed ? earModel : null}
              earCrashed={ear.crashed}
              onRetryEar={() => {
                retryOnPhone("tajweed");
                setEar({ allowed: modelAllowed && settings.checkTajweed && tajweedEar.supported(), eager: false, crashed: false, missed: null });
              }}
              allowed={modelAllowed}
              noGpu={iosNoGpu && settings.quranModel}
              disabledByCrash={whisperDisabledByCrashes()}
              onReEnable={() => {
                reEnableWhisper();
                setEngineTick((t) => t + 1);
              }}
            />
          </div>
        )}
        <div className="pointer-events-auto flex items-center gap-2 rounded-full bg-surface/90 py-1.5 pl-1.5 pr-2 shadow-soft ring-1 ring-ink/10 backdrop-blur">
          {recording ? (
            <button onClick={() => void stop()} className="relative grid h-14 w-14 shrink-0 place-items-center" aria-label="Stop reciting">
              <VoiceRing engineRef={engineRef} />
              <span className="relative grid h-12 w-12 place-items-center rounded-full bg-red-600 text-white shadow-soft transition active:scale-95">
                <span className="h-5 w-5 rounded-md bg-white" />
              </span>
            </button>
          ) : (
            <button
              onClick={() => void start()}
              disabled={phase === "processing"}
              className="group relative grid h-14 w-14 shrink-0 place-items-center disabled:opacity-60"
              aria-label="Start reciting"
            >
              <span className="relative grid h-12 w-12 place-items-center rounded-full bg-emerald text-white shadow-soft transition group-active:scale-95">
                {phase === "processing" ? (
                  <span className="h-6 w-6 animate-spin rounded-full border-[3px] border-white/40 border-t-white" />
                ) : (
                  <MicIcon className="h-7 w-7" />
                )}
              </span>
            </button>
          )}
          <span className="min-w-[4.5rem] text-sm font-bold text-ink/70">
            {recording ? (
              <span className="inline-flex items-center gap-1.5 text-ink">
                <span className="rec-dot h-2 w-2 rounded-full bg-red-500" />
                {formatTime(seconds)}
              </span>
            ) : phase === "processing" ? (
              (progress ?? "Checking…")
            ) : model.status === "loading" && modelAllowed ? (
              `Model ${model.percent}%`
            ) : phase === "done" || phase === "error" ? (
              "Recite again"
            ) : (
              "Recite"
            )}
          </span>
          {!recording && phase !== "processing" && (
            <button
              onClick={() => setReading({ mode: "listen" })}
              className="grid h-9 w-9 place-items-center rounded-full text-ink/70 transition hover:bg-ink/5"
              aria-label="Switch to listening"
              title="Switch to listening"
            >
              <NavIcon name="play" className="h-6 w-6" />
            </button>
          )}
          <button
            onClick={() => setDockOpen((o) => !o)}
            className="grid h-9 w-9 place-items-center rounded-full text-ink/70 transition hover:bg-ink/5"
            aria-label={dockOpen ? "Hide options" : "More options"}
            aria-expanded={dockOpen}
          >
            <svg viewBox="0 0 24 24" className={`h-5 w-5 transition-transform ${dockOpen ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
              <path d="M6 15l6-6 6 6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}

/** What is listening, in one honest line. */
function EngineStatus({
  model,
  vowelModel,
  vowelsCrashed,
  onRetryVowels,
  ear,
  earCrashed,
  onRetryEar,
  allowed,
  noGpu,
  disabledByCrash,
  onReEnable,
}: {
  model: { status: string; percent: number; device: string | null };
  /** The vowel model, where it is used (a computer). */
  vowelModel: { status: string; percent: number; device: VowelDevice } | null;
  /** It was tried on this phone and the page reloaded: switched off again. */
  vowelsCrashed: boolean;
  onRetryVowels: () => void;
  /** The tajweed ear, where it is used. */
  ear: { status: string; percent: number } | null;
  earCrashed: boolean;
  onRetryEar: () => void;
  allowed: boolean;
  /** An iPhone whose Safari has no WebGPU: the model is not run there. */
  noGpu: boolean;
  disabledByCrash: boolean;
  onReEnable: () => void;
}) {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  if (!hydrated) return <p className="mt-2 h-4" />;
  let text: React.ReactNode;
  if (disabledByCrash) {
    text = (
      <>
        Listening via your browser — the Quran model is off after a crash on this device.{" "}
        <button onClick={onReEnable} className="font-semibold text-emerald-bright underline underline-offset-2">
          Try it again
        </button>
      </>
    );
  } else if (noGpu) {
    text = "This iPhone's browser can't run the Quran model yet (it needs WebGPU, in iOS 26 and later), so its speech service listens instead and may send audio to Apple.";
  } else if (!allowed) {
    text = "Listening via your browser's speech service (the Quran model is off in Options; in Chrome the service sends audio to Google).";
  } else if (model.status === "ready") {
    text = `Listening with Tarteel's Quran model on your device${model.device === "webgpu" ? " (graphics chip)" : ""} — your voice stays here.`;
  } else if (model.status === "loading") {
    text = `Getting the Quran listening model ready… ${model.percent}% (about ${ASR_MODEL.approxMb} MB, only once). Until then your browser's speech service listens — in Chrome it sends audio to Google.`;
  } else if (model.status === "failed") {
    text = "The Quran model could not load here, so your browser's speech service listens instead (in Chrome it sends audio to Google).";
  } else {
    text = "Tap the mic to start.";
  }
  // While the Quran model downloads the browser's speech service listens.
  const quranModel = allowed && !noGpu && !disabledByCrash && model.status === "ready";
  const vowelText = allowed && model.status === "idle" ? null : vowelStatusLine(quranModel, vowelModel);
  return (
    <>
      <p className="mt-2 text-center text-xs font-semibold text-ink/70">{text}</p>
      {vowelsCrashed && (
        <p className="mt-1 text-center text-xs font-semibold text-ink/70">
          The vowel checker was switched off on this phone: the page reloaded while it ran (too little memory).{" "}
          <button onClick={onRetryVowels} className="font-semibold text-emerald-bright underline underline-offset-2">
            Try it again
          </button>
        </p>
      )}
      {vowelText && <p className="mt-1 text-center text-xs font-semibold text-ink/70">{vowelText}</p>}
      {earCrashed && (
        <p className="mt-1 text-center text-xs font-semibold text-ink/70">
          The tajweed ear was switched off on this phone: the page reloaded while it ran (too little memory).{" "}
          <button onClick={onRetryEar} className="font-semibold text-emerald-bright underline underline-offset-2">
            Try it again
          </button>
        </p>
      )}
      {quranModel && ear?.status === "ready" && <p className="mt-1 text-center text-xs font-semibold text-ink/70">Tajweed is listened for too, and shown after you finish.</p>}
      {quranModel && ear?.status === "loading" && (
        <p className="mt-1 text-center text-xs font-semibold text-ink/70">
          Getting the tajweed ear ready… {ear.percent}% (about {TAJWEED_MODEL.approxMb} MB, only once).
        </p>
      )}
    </>
  );
}

/** A ring round the mic that swells with the reciter's voice: seen at once
 *  that the voice is heard (and that the microphone is not picking up
 *  anything, when it stays still). Read every frame, outside React state. */
function VoiceRing({ engineRef }: { engineRef: React.MutableRefObject<ReciteEngine | null> }) {
  const el = useRef<HTMLSpanElement | null>(null);
  useEffect(() => {
    let raf = 0;
    const frame = () => {
      const level = engineRef.current?.level ?? 0;
      if (el.current) {
        el.current.style.transform = `scale(${1 + level * 0.45})`;
        el.current.style.opacity = String(0.25 + level * 0.6);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [engineRef]);
  return <span ref={el} className="absolute inset-0 rounded-full bg-red-500/50 transition-transform duration-75" aria-hidden />;
}

/** The running tally shown under the live transcript while reciting. */
function LiveTally({
  correct,
  missing,
  wrong,
  extra,
  detecting,
}: {
  correct: number;
  missing: number;
  wrong: number;
  extra: number;
  detecting: boolean;
}) {
  return (
    <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm font-bold">
      <span className="text-emerald-bright">✓ {correct}</span>
      {detecting ? (
        <>
          <span className={wrong > 0 ? "font-extrabold text-gold-soft" : "text-ink/70"}>✗ {wrong} wrong</span>
          <span className={missing > 0 ? "font-extrabold text-ink" : "text-ink/70"}>↷ {missing} skipped</span>
          <span className={extra > 0 ? "font-extrabold text-gold-soft" : "text-ink/70"}>+ {extra} added</span>
        </>
      ) : (
        <span className="text-ink/70">Recite at your own pace.</span>
      )}
    </div>
  );
}

function HifzToggle({
  level,
  onSelect,
  onPeekWord,
  onPeekVerse,
}: {
  level: number;
  onSelect: (l: number) => void;
  onPeekWord: () => void;
  onPeekVerse: () => void;
}) {
  const labels = ["Off", "Some", "Most", "All"];
  return (
    <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
      <button
        onClick={() => onSelect((level + 1) % 4)}
        className={`rounded-xl border-2 px-3 py-2 text-sm font-extrabold transition ${
          level > 0 ? "border-gold bg-gold/15 text-gold-soft" : "border-ink/15 text-ink/70 hover:border-ink/30"
        }`}
        title="Memorise: hide words and reveal them as you recite"
      >
        Hide words · {labels[level]}
      </button>
      {level > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button onClick={onPeekWord} className="whitespace-nowrap rounded-lg border-2 border-gold/40 px-2 py-1 text-xs font-bold text-gold-soft hover:bg-gold/10">
            Show word
          </button>
          <button onClick={onPeekVerse} className="whitespace-nowrap rounded-lg border-2 border-gold/40 px-2 py-1 text-xs font-bold text-gold-soft hover:bg-gold/10">
            Show verse
          </button>
        </div>
      )}
    </div>
  );
}

function ResultsPanel({
  feedback,
  onReset,
  mistakes,
  surahNumber,
  recordingUrl,
  hesitations,
  vowelDevice,
  tajweedSays,
  tajweedNotes,
}: {
  feedback: Verdict;
  /** Where the vowel model ran for this recitation, if it did. */
  vowelDevice: VowelDevice;
  /** What the tajweed ear did; null when it is off. */
  tajweedSays: string | null;
  tajweedNotes: TajweedNote[];
  onReset: () => void;
  mistakes: Mistake[];
  surahNumber: number;
  recordingUrl?: string;
  hesitations: (Hesitation & { word: string; verse: number })[];
}) {
  const count = (st: WordStatus) => feedback.alignment.words.filter((w) => w.status === st).length;
  const vowelLine = vowelResultLine(feedback.vowels, vowelDevice);

  // Confidence gate: if we could not hear clearly, never show a score or red
  // marks — that would tell a correct reciter she failed. Show an honest state.
  if (!feedback.reliable) {
    return (
      <div className="animate-in rounded-3xl border-2 border-amber-400/40 bg-amber-400/15 p-5 shadow-soft">
        <h2 className="text-2xl font-extrabold text-ink">We could not hear you clearly</h2>
        <p className="mt-2 text-base font-semibold text-ink/70">
          To avoid marking your recitation wrong by mistake, we are not scoring this attempt. Try again a little closer to
          the microphone, in a quieter place, and recite at a steady pace.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button onClick={onReset} className="btn-primary">
            Try again
          </button>
          <HearYourselfButton recordingUrl={recordingUrl} />
        </div>
        <details className="mt-4 text-xs text-ink/70">
          <summary className="cursor-pointer">What we heard</summary>
          <p className="ayah mt-1 text-lg" dir="rtl">
            {feedback.transcript || "—"}
          </p>
        </details>
      </div>
    );
  }

  return (
    <div className="animate-in card p-5">
      <div className="flex items-center gap-4">
        <ScoreRing score={feedback.score} />
        <div className="min-w-0">
          <h2 className="text-2xl font-extrabold text-ink">Your recitation</h2>
          <p className="text-base font-semibold text-ink/70">{feedback.summary}</p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button onClick={onReset} className="btn-primary">
          Try again
        </button>
        <HearYourselfButton recordingUrl={recordingUrl} />
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <Stat
          label="Correct words"
          value={count("correct")}
          tone="good"
          note={count("close") > 0 ? `+ ${count("close")} nearly right` : undefined}
        />
        <Stat label="Needs work" value={count("wrong")} tone="warn" />
        <Stat label="Skipped" value={count("missing")} tone="muted" />
        <Stat label="Not heard" value={feedback.unclear} tone="muted" />
      </div>

      {feedback.unclear > 0 && (
        <p className="mt-3 rounded-xl bg-surface-2 p-3 text-sm font-semibold text-ink/70">
          The grey words with a dashed line are ones we could not hear clearly — noise, a quiet stretch, or the model missing
          them. They are not counted against you. Recite them again if you like.
        </p>
      )}

      {vowelLine?.short && <p className="mt-3 rounded-xl bg-surface-2 p-3 text-sm font-semibold text-ink/70">{vowelLine.text}</p>}

      {feedback.extras.length > 0 && (
        <p className="mt-2 text-sm font-semibold text-ink/70">
          Words heard that are not in the text:{" "}
          <span className="font-arabic text-sm text-ink/70" dir="rtl">
            {feedback.extras.slice(0, 12).join(" · ")}
          </span>
        </p>
      )}

      {hesitations.length > 0 && (
        <div className="mt-4 rounded-xl border-2 border-ink/10 bg-surface p-3 text-sm">
          <p className="text-xs font-extrabold uppercase tracking-wide text-ink/70">Hesitations ({hesitations.length})</p>
          <p className="mt-1 text-sm font-semibold text-ink/70">
            You paused for a while before these words — the places memory is still thin.
          </p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {hesitations.slice(0, 12).map((h, i) => (
              <li key={i} className="rounded-lg bg-surface-2 px-2.5 py-1 ring-1 ring-ink/5">
                <span className="ayah text-lg" dir="rtl">
                  {h.word}
                </span>
                <span className="ml-2 text-xs text-ink/70">
                  verse {h.verse} · {h.seconds.toFixed(1)} s
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <MistakeReview mistakes={mistakes} surahNumber={surahNumber} recordingUrl={recordingUrl} />

      {tajweedSays && <TajweedReview line={tajweedSays} notes={tajweedNotes} surahNumber={surahNumber} recordingUrl={recordingUrl} />}

      <details className="mt-4 text-base">
        <summary className="cursor-pointer font-bold text-ink/70 transition hover:text-ink/80">What we heard (transcript)</summary>
        <p className="ayah mt-2 text-xl" dir="rtl">
          {feedback.transcript}
        </p>
        <p className="mt-1 text-xs text-ink/70">
          Heard by {feedback.engine}. {vowelLine && !vowelLine.short ? `${vowelLine.text} ` : ""}The ending of a word you paused on is
          not judged. Recognition can still slip — if a word is marked wrong but you said it right, it may
          be the recogniser, not you. Tap “You” to hear yourself.
        </p>
      </details>
    </div>
  );
}

function ScoreRing({ score }: { score: number }) {
  const color = score >= 85 ? "var(--good)" : score >= 60 ? "var(--warn)" : "var(--bad)";
  const r = 26;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - Math.max(0, Math.min(100, score)) / 100);
  return (
    <div className="relative h-24 w-24 shrink-0">
      <svg viewBox="0 0 64 64" className="h-full w-full -rotate-90">
        <circle cx="32" cy="32" r={r} fill="none" stroke="var(--track)" strokeWidth="6" />
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-3xl font-extrabold" style={{ color: score >= 60 && score < 85 ? "rgb(var(--c-gold-soft))" : color }}>
        {score}
      </span>
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
  note,
}: {
  label: string;
  value: number;
  tone: "good" | "bad" | "warn" | "muted";
  /** A second, smaller line (words that were nearly right). */
  note?: string;
}) {
  const color = tone === "good" ? "var(--good)" : tone === "bad" ? "var(--bad)" : tone === "warn" ? "rgb(var(--c-gold-soft))" : "rgb(var(--c-ink) / 0.7)";
  return (
    <div className="rounded-2xl border-2 border-ink/10 bg-surface-2 p-3 text-center">
      <div className="text-3xl font-extrabold" style={{ color }}>
        {value}
      </div>
      <div className="text-sm font-bold text-ink/70">{label}</div>
      {note && <div className="mt-0.5 text-xs font-semibold text-ink/70">{note}</div>}
    </div>
  );
}


function formatTime(s: number): string {
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${mm}:${ss.toString().padStart(2, "0")}`;
}
