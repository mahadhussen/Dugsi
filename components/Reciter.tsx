"use client";

// Recite: the reciter reads aloud, Dugsi follows word by word and judges.
//
// This file is the flow (when and why). How the listening works lives in
// lib/listen/recite-engine.ts; what is true about each word lives in the pure
// follower (lib/follow). Live marks come from the follower as pieces are
// decoded; the verdict is ready the moment the last piece is, with no second
// pass over the recording.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import BookView from "./BookView";
import { Choices, Group, Row } from "./SettingsParts";
import { isMaskedSlot } from "@/lib/hifz";
import { useT } from "@/lib/i18n";
import { useReciter } from "@/lib/reciter-store";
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
import { pageOf } from "@/lib/quran/layout";
import { getReaderPosition } from "@/lib/reader-store";
import { setReading } from "@/lib/reading-store";
import { listenHere } from "@/lib/switch-mode";
import { stopVerse } from "@/lib/verse-player";
import { Icon } from "./Icon";
import MistakeReview, { HearYourselfButton, type Mistake } from "./MistakeReview";
import TajweedReview, { type TajweedNote } from "./TajweedReview";

type Phase = "idle" | "recording" | "processing" | "done" | "error" | "unsupported";

const AUTO_STOP_MS = 6000;

export default function Reciter({
  ayat,
  surahNumber,
  trackProgress = false,
  wordOffset = 0,
  onRecordingChange,
  sheet,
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
  /** Draws the sheet of options, when it is open, with these at the top. */
  sheet?: (extra: React.ReactNode) => React.ReactNode;
}) {
  const t = useT();
  const { reciterId } = useReciter();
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
    setProgress(t("Lyssnar på det sista", "Checking the last verse"));
    const result = await engine.stop((waiting) =>
      setProgress(waiting > 1 ? t(`${waiting} delar kvar`, `${waiting} pieces left`) : t("Lyssnar på det sista", "Checking the last verse")),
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
          ? t(`Koranmodellen hämtas fortfarande (${asr.percent} %). Läs igen om en liten stund. Den hämtas bara en gång.`, `The Quran listening model is still downloading (${asr.percent}%). Recite again in a moment. It only downloads once.`)
          : t("Vi hörde ingen läsning. Försök igen lite närmare mikrofonen.", "We could not hear any recitation. Try again a little closer to the microphone."),
      );
      setPhase("error");
      return;
    }
    setVowelDevice(result.vowelDevice);
    // Allowed but not given to the engine: this surah's sounds were not here.
    setTajweed({ report: result.tajweed, missed: ear.allowed ? result.tajweedMissed ?? "sounds" : ear.missed });
    setFeedback(result.verdict);
    setPhase("done");
  }, [surahNumber, wordOffset, ear.allowed, ear.missed, t]);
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
          ? t("Dugsi får inte använda mikrofonen. Tillåt den och försök igen.", "Dugsi may not use the microphone. Allow it and try again.")
          : t("Mikrofonen gick inte att starta här. Ladda om sidan eller prova en annan webbläsare.", "The microphone could not be started here. Reload the page, or try another browser."),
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
  const handleTurn = useCallback(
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
      tajweedSays: tajweedLine(report, tajweed.missed, settings.lang),
      tajweedNotes: (report?.remarks ?? []).map((r) => {
        const fw = flatWords[r.refIndex];
        return { refIndex: r.refIndex, rule: r.rule, counts: r.counts, uthmani: fw?.word.uthmani ?? "", verse: fw?.ayah ?? 1, indexInAyah: fw?.indexInAyah, time: feedback.clips[r.refIndex] };
      }),
    };
  }, [feedback, tajweed, flatWords, settings.lang]);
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

  // Memorisation peeking from where the reciter is, or from the open page.
  const opened = useRef({ first: 1, last: 1 });
  const handleOpen = useCallback((first: number, last: number) => {
    opened.current = { first, last };
  }, []);
  const nextHidden = (): number | null => {
    if (hifz <= 0) return null;
    const visible = showingLive ? liveStatuses : scored ? statuses : undefined;
    const hidden = (idx: number) => {
      const st = visible?.[idx];
      return st !== "correct" && st !== "close" && isMaskedSlot(idx, hifz) && !revealed.has(idx);
    };
    const after = (from: number) => {
      for (let idx = Math.max(0, from); idx < flatWords.length; idx++) if (hidden(idx)) return idx;
      return null;
    };
    if (recording) return after(livePointer);
    // On the page that lies open, then onwards, then whatever is left before it.
    return after(flatWords.findIndex((w) => pageOf(surahNumber, w.ayah) >= opened.current.first)) ?? after(0);
  };
  // What is shown must be seen: on another page, the book turns to it.
  const showPageOf = (idx: number) => {
    const { ayah } = flatWords[idx];
    const page = pageOf(surahNumber, ayah);
    if (!recording && (page < opened.current.first || page > opened.current.last)) setReading({ surah: surahNumber, verse: ayah });
  };
  const peekWord = () => {
    const idx = nextHidden();
    if (idx === null) return;
    peeksRef.current++;
    reveal(idx);
    showPageOf(idx);
  };
  const peekVerse = () => {
    const idx = nextHidden();
    if (idx === null) return;
    peeksRef.current++;
    const verse = flatWords[idx].ayah;
    showPageOf(idx);
    setRevealed((prev) => {
      const next = new Set(prev);
      flatWords.forEach((fw, i) => {
        if (fw.ayah === verse) next.add(i);
      });
      return next;
    });
  };

  // The result stands above the page on a phone: bring it into view.
  const resultsRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (phase === "done" && feedback) resultsRef.current?.scrollIntoView({ block: "start" });
  }, [phase, feedback]);

  const seconds = Math.floor(snap?.seconds ?? 0);
  const judged = showingLive ? liveStatuses : scored ? statuses : undefined;

  const mine = (
    <Group title={t("Lära sig utantill", "Learning by heart")}>
      <Choices
        legend={t("Göm ord", "Hide words")}
        hint={t("Tryck på ett gömt ord för att se det", "Press a hidden word to see it")}
        value={hifz}
        options={[
          { id: 0, label: t("Inga", "None") },
          { id: 1, label: t("Några", "Some") },
          { id: 2, label: t("Många", "Most") },
          { id: 3, label: t("Alla", "All") },
        ]}
        onChange={setHifz}
      />
      {hifz > 0 && (
        <Row>
          <div className="flex gap-2">
            <button onClick={peekWord} className="btn-quiet flex-1 text-base">
              {t("Visa ett ord", "Show a word")}
            </button>
            <button onClick={peekVerse} className="btn-quiet flex-1 text-base">
              {t("Visa versen", "Show the verse")}
            </button>
          </div>
        </Row>
      )}
      {recording && (
        <Row>
          <p className="text-lg text-ink">{t("Det här hörs nu", "What is heard now")}</p>
          <p className="ayah mt-1 text-2xl text-ink" dir="rtl" lang="ar">
            {snap?.heard || "…"}
          </p>
          <LiveTally correct={liveCounts.correct} missing={liveCounts.missing} wrong={liveCounts.wrong} extra={snap?.extras ?? 0} detecting={settings.liveMistakes} />
        </Row>
      )}
      <Row>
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
            setEngineTick((n) => n + 1);
          }}
        />
      </Row>
    </Group>
  );

  const note = error ?? (phase === "unsupported" ? t("Mikrofonen går inte att använda här. Öppna Dugsi i Chrome eller Safari för att läsa själv.", "The microphone cannot be used here. Open Dugsi in Chrome or Safari to recite.") : null);

  return (
    <>
      <BookView
        ayat={ayat}
        surahNumber={surahNumber}
        statuses={judged}
        remarks={remarks}
        activeIndex={recording ? livePointer : undefined}
        strict
        live={busy}
        maskLevel={hifz}
        initialTopVerse={initialTopVerse}
        resultFrom={phase === "done" && feedback ? startedAt : undefined}
        onTurn={handleTurn}
        onOpen={handleOpen}
        revealed={revealed}
        onReveal={reveal}
        beside={
          feedback && phase === "done" ? (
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
          ) : undefined
        }
      >
        {note ? (
          <p role="alert" className="book-note">
            {note}
          </p>
        ) : phase === "idle" && modelAllowed && model.status === "loading" ? (
          <p className="book-note">{t(`Gör sig redo att lyssna, ${model.percent} %`, `Getting ready to listen, ${model.percent}%`)}</p>
        ) : null}
        {recording ? (
          <>
            <button onClick={() => void stop()} className="btn relative min-w-0 flex-[2] bg-[#b3261e] text-white">
              <VoiceRing engineRef={engineRef} />
              <span aria-hidden className="relative h-5 w-5 rounded bg-white" />
              <span className="relative">{t("Klar", "Done")}</span>
              <span className="relative tabular-nums">{formatTime(seconds)}</span>
            </button>
            {hifz > 0 && (
              <button onClick={peekWord} className="btn-quiet min-w-0 flex-1">
                {t("Visa ord", "Show word")}
              </button>
            )}
          </>
        ) : phase === "processing" ? (
          <button disabled className="btn-primary min-w-0 flex-1 !opacity-100">
            <span aria-hidden className="h-6 w-6 shrink-0 animate-spin rounded-full border-[3px] border-white/40 border-t-white" />
            {progress ?? t("Lyssnar klart", "Checking")}
          </button>
        ) : (
          <>
            <button onClick={() => listenHere(reciterId)} className="btn-outline min-w-0 flex-1">
              <Icon name="play" />
              {t("Lyssna", "Listen")}
            </button>
            {phase !== "unsupported" && (
              <button onClick={() => void start()} className="btn-primary min-w-0 flex-1">
                <Icon name="mic" />
                {phase === "done" || phase === "error" ? t("Läs igen", "Again") : t("Börja läsa", "Start")}
              </button>
            )}
          </>
        )}
      </BookView>
      {sheet?.(mine)}
    </>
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
  const t = useT();
  const { lang } = useSettings();
  let text: string;
  if (disabledByCrash) {
    text = t("Webbläsaren lyssnar. Koranmodellen stängdes av efter en krasch på den här enheten.", "Your browser listens. The Quran model is off after a crash on this device.");
  } else if (noGpu) {
    text = t(
      "Webbläsaren på den här telefonen klarar inte Koranmodellen än (den behöver WebGPU, som finns från iOS 26). Dess taltjänst lyssnar i stället och kan skicka ljud till Apple.",
      "This iPhone's browser can't run the Quran model yet (it needs WebGPU, in iOS 26 and later), so its speech service listens instead and may send audio to Apple.",
    );
  } else if (!allowed) {
    text = t("Webbläsarens taltjänst lyssnar, för Koranmodellen är av. I Chrome skickar den ljud till Google.", "Your browser's speech service listens, because the Quran model is off. In Chrome it sends audio to Google.");
  } else if (model.status === "ready") {
    text = t("Tarteels Koranmodell lyssnar här på din enhet. Din röst stannar här.", "Tarteel's Quran model listens on your device. Your voice stays here.");
  } else if (model.status === "loading") {
    text = t(
      `Koranmodellen hämtas, ${model.percent} % (ungefär ${ASR_MODEL.approxMb} MB, bara en gång). Tills dess lyssnar webbläsarens taltjänst, och i Chrome skickar den ljud till Google.`,
      `Getting the Quran model, ${model.percent}% (about ${ASR_MODEL.approxMb} MB, only once). Until then your browser's speech service listens, and in Chrome it sends audio to Google.`,
    );
  } else if (model.status === "failed") {
    text = t("Koranmodellen gick inte att hämta här, så webbläsarens taltjänst lyssnar i stället. I Chrome skickar den ljud till Google.", "The Quran model could not load here, so your browser's speech service listens instead. In Chrome it sends audio to Google.");
  } else {
    text = t("Koranmodellen hämtas när du börjar läsa.", "The Quran model is fetched when you start.");
  }
  // While the Quran model downloads the browser's speech service listens.
  const quranModel = allowed && !noGpu && !disabledByCrash && model.status === "ready";
  const vowelText = allowed && model.status === "idle" ? null : vowelStatusLine(quranModel, vowelModel, lang);
  const again = (onClick: () => void) => (
    <button onClick={onClick} className="block min-h-12 text-emerald-bright underline underline-offset-4">
      {t("Prova igen", "Try it again")}
    </button>
  );
  return (
    <div className="space-y-2 text-sm text-ink/70">
      <h3 className="text-lg text-ink">{t("Vem lyssnar?", "Who is listening?")}</h3>
      <p>{text}</p>
      {disabledByCrash && again(onReEnable)}
      {vowelsCrashed && (
        <div>
          <p>{t("Vokalerna kontrolleras inte på den här telefonen: sidan laddades om när det prövades, för minnet tog slut.", "The vowel checker was switched off on this phone: the page reloaded while it ran (too little memory).")}</p>
          {again(onRetryVowels)}
        </div>
      )}
      {vowelText && <p>{vowelText}</p>}
      {earCrashed && (
        <div>
          <p>{t("Tajwid kontrolleras inte på den här telefonen: sidan laddades om när det prövades, för minnet tog slut.", "The tajweed ear was switched off on this phone: the page reloaded while it ran (too little memory).")}</p>
          {again(onRetryEar)}
        </div>
      )}
      {quranModel && ear?.status === "ready" && <p>{t("Tajwid lyssnas också efter och visas när du är klar.", "Tajweed is listened for too, and shown after you finish.")}</p>}
      {quranModel && ear?.status === "loading" && (
        <p>{t(`Tajwidmodellen hämtas, ${ear.percent} % (ungefär ${TAJWEED_MODEL.approxMb} MB, bara en gång).`, `Getting the tajweed model, ${ear.percent}% (about ${TAJWEED_MODEL.approxMb} MB, only once).`)}</p>
      )}
    </div>
  );
}

/** Light behind the button that grows with the reciter's voice: seen at once
 *  that the voice is heard (and that the microphone is not picking up
 *  anything, when it stays still). Read every frame, outside React state. */
function VoiceRing({ engineRef }: { engineRef: React.MutableRefObject<ReciteEngine | null> }) {
  const el = useRef<HTMLSpanElement | null>(null);
  useEffect(() => {
    let raf = 0;
    const frame = () => {
      const level = engineRef.current?.level ?? 0;
      if (el.current) {
        el.current.style.transform = `scaleX(${Math.min(1, level * 1.4)})`;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [engineRef]);
  return <span ref={el} className="absolute inset-0 origin-left rounded-2xl bg-black/25" style={{ transform: "scaleX(0)" }} aria-hidden />;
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
  const t = useT();
  return (
    <p className="mt-2 text-sm text-ink/70">
      {detecting
        ? t(`${correct} rätt, ${wrong} fel, ${missing} överhoppade, ${extra} extra`, `${correct} right, ${wrong} wrong, ${missing} skipped, ${extra} added`)
        : t(`${correct} rätt. Läs i din egen takt.`, `${correct} right. Recite at your own pace.`)}
    </p>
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
  const t = useT();
  const { lang } = useSettings();
  const count = (st: WordStatus) => feedback.alignment.words.filter((w) => w.status === st).length;
  const vowelLine = vowelResultLine(feedback.vowels, vowelDevice, lang);

  // Confidence gate: if we could not hear clearly, never show a score or red
  // marks: that would tell a correct reciter they failed. Show an honest state.
  if (!feedback.reliable) {
    return (
      <div className="enter pb-6">
        <h2 className="font-serif text-3xl text-ink">{t("Vi hörde dig inte tydligt", "We could not hear you clearly")}</h2>
        <p className="mt-2 text-lg text-ink">
          {t(
            "Därför bedömer vi inte den här läsningen, så att inget rätt blir kallat fel. Läs igen lite närmare mikrofonen, där det är tyst, i lugn takt.",
            "So we are not judging this attempt, rather than call something right wrong. Recite again a little closer to the microphone, where it is quiet, at a steady pace.",
          )}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <HearYourselfButton recordingUrl={recordingUrl} />
          <button onClick={onReset} className="btn-quiet">
            {t("Stäng", "Close")}
          </button>
        </div>
        <Heard text={feedback.transcript || "…"} />
      </div>
    );
  }

  const right = count("correct");
  const judged = feedback.alignment.words.length - feedback.unclear;
  const lines: [string, number, string][] = [
    [t("Rätt", "Right"), right, "text-[color:var(--good)]"],
    [t("Nästan rätt", "Nearly right"), count("close"), "text-ink"],
    [t("Öva mer på", "Needs work"), count("wrong"), "text-[color:var(--wrong)]"],
    [t("Överhoppade", "Skipped"), count("missing"), "text-ink"],
    [t("Hördes inte", "Not heard"), feedback.unclear, "text-ink"],
  ];
  return (
    <div className="enter pb-6">
      <h2 className="font-serif text-3xl text-ink">{t("Din läsning", "Your recitation")}</h2>
      <p className="mt-1 text-lg text-ink">
        {judged > 0
          ? t(`${right} av ${judged} ord är rätt.`, `${right} of ${judged} words are right.`)
          : t("Det du läste gick inte att hitta i de här verserna. Läs något som syns på sidan.", "What you read could not be found in these verses. Recite something you can see on the page.")}
      </p>
      <dl className="mt-3 divide-y divide-ink/10 border-y border-ink/10">
        {lines.filter(([, n], i) => i === 0 || n > 0).map(([label, n, colour]) => (
          <div key={label} className="flex min-h-12 items-baseline justify-between gap-4 py-2">
            <dt className="text-lg text-ink">
              {label}
            </dt>
            <dd className={`font-serif text-2xl ${colour}`}>{n}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 flex flex-wrap gap-3">
        <HearYourselfButton recordingUrl={recordingUrl} />
        <button onClick={onReset} className="btn-quiet">
          {t("Stäng", "Close")}
        </button>
      </div>

      {feedback.unclear > 0 && (
        <p className="mt-4 text-base text-ink/70">
          {t("Orden med streckad linje hördes inte tydligt. De räknas inte emot dig.", "The words with a dashed line could not be heard clearly. They are not counted against you.")}
        </p>
      )}
      {vowelLine?.short && <p className="mt-3 text-base text-ink/70">{vowelLine.text}</p>}
      {feedback.extras.length > 0 && (
        <p className="mt-3 text-base text-ink/70">
          {t("Ord som hördes men inte står i texten:", "Words heard that are not in the text:")}{" "}
          <span className="font-arabic text-xl text-ink" dir="rtl" lang="ar">
            {feedback.extras.slice(0, 12).join("، ")}
          </span>
        </p>
      )}

      <MistakeReview mistakes={mistakes} surahNumber={surahNumber} recordingUrl={recordingUrl} />

      {tajweedSays && <TajweedReview line={tajweedSays} notes={tajweedNotes} surahNumber={surahNumber} recordingUrl={recordingUrl} />}

      {hesitations.length > 0 && (
        <section className="mt-6">
          <h3 className="font-serif text-2xl text-ink">{t("Här stannade du till", "Where you paused")}</h3>
          <p className="text-base text-ink/70">{t("Före de här orden var det tyst en stund. Där kan minnet behöva mer övning.", "It was quiet for a while before these words. Memory may need more practice there.")}</p>
          <ul className="mt-2 divide-y divide-ink/10">
            {hesitations.slice(0, 12).map((h, i) => (
              <li key={i} className="flex items-center justify-between gap-4 py-1">
                <span className="text-base text-ink/70">
                  {t(`Vers ${h.verse}, ${h.seconds.toFixed(1).replace(".", ",")} sekunder`, `Verse ${h.verse}, ${h.seconds.toFixed(1)} seconds`)}
                </span>
                <span className="font-quran text-2xl leading-loose text-ink" dir="rtl" lang="ar">
                  {h.word}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Heard text={feedback.transcript}>
        {t(`Lyssnade: ${feedback.engine}. `, `Heard by ${feedback.engine}. `)}
        {vowelLine && !vowelLine.short ? `${vowelLine.text} ` : ""}
        {t(
          "Slutet på ett ord du stannade på bedöms inte. Lyssnaren kan höra fel. Sa du ett ord rätt och det ändå är markerat, lyssna på dig själv.",
          "The ending of a word you paused on is not judged. Recognition can still slip: if a word is marked wrong but you said it right, hear yourself.",
        )}
      </Heard>
    </div>
  );
}

function Heard({ text, children }: { text: string; children?: React.ReactNode }) {
  const t = useT();
  return (
    <details className="mt-4">
      <summary className="flex min-h-12 cursor-pointer items-center text-lg text-emerald-bright">{t("Det här hördes", "What was heard")}</summary>
      <p className="ayah text-xl text-ink" dir="rtl" lang="ar">
        {text}
      </p>
      {children && <p className="mt-2 text-sm text-ink/70">{children}</p>}
    </details>
  );
}

function formatTime(s: number): string {
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${mm}:${ss.toString().padStart(2, "0")}`;
}
