"use client";

import { placeIn } from "@/lib/reader-store";
import { useReading } from "@/lib/reading-store";
import { switchMode } from "@/lib/switch-mode";
import { useT } from "@/lib/i18n";
import { Icon } from "./Icon";
import { Group, Choices, Row } from "./SettingsParts";
import ReciterAvatar from "./ReciterAvatar";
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
 * the two buttons in the bar under the page, and the lock-screen card; the rest
 * of the controls are ListenOptions, in the sheet.
 */
export default function ListenPlayer({ surahId, onSurahChange, onWordChange, startVerse }: Props) {
  const { reciter, reciterId } = useReciter();
  const listen = useListen();
  const t = useT();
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
  // Started by the same tap that opened it, it is already on its way.
  const opening = useRef({ surahId, startVerse, already: listen.playing && listen.at.surah === surahId });
  useEffect(() => {
    const { surahId: s, startVerse: v, already } = opening.current;
    if (!already) seek({ surah: s, verse: v ?? placeIn(s) ?? 1 });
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
        title: perAyah ? `${meta.transliteration}, ${t(`vers ${verse} av ${ayahCount}`, `verse ${verse} of ${ayahCount}`)}` : meta.transliteration,
        artist: reciter.name,
        album: "Dugsi",
      });
    } catch {
      // Some browsers restrict MediaMetadata — safe to skip.
    }
  }, [perAyah, meta.transliteration, verse, ayahCount, reciter.name, t]);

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

  const loading = listen.status === "loading" && listen.playing;
  const loop = listen.loop;
  const again = loop && loop.times !== 1 ? (loop.from.verse === loop.to.verse ? t(`Upprepar vers ${loop.from.verse}`, `Repeating verse ${loop.from.verse}`) : t(`Upprepar vers ${loop.from.verse} till ${loop.to.verse}`, `Repeating verses ${loop.from.verse} to ${loop.to.verse}`)) : listen.repeat ? t("Upprepar suran", "Repeating the surah") : null;

  return (
    <>
      {listen.status === "error" ? (
        <p role="alert" className="book-note text-bad">
          {t("Ljudet gick inte att hämta. Tryck på Lyssna igen eller välj en annan röst.", "The sound could not be fetched. Press Listen again, or choose another voice.")}
        </p>
      ) : again && listen.playing ? (
        <p className="book-note">
          {again}
          {loop?.times ? ` (${loop.done + 1}/${loop.times})` : ""}
          <button
            onClick={() => {
              clearLoop();
              setRepeat(false);
            }}
            className="ml-3 min-h-12 px-2 text-emerald-bright underline underline-offset-4"
          >
            {t("Sluta", "Stop")}
          </button>
        </p>
      ) : null}
      <button onClick={() => (listen.playing ? enginePause() : enginePlay())} className="btn-primary min-w-0 flex-1" aria-busy={loading}>
        {loading ? <span aria-hidden className="h-6 w-6 shrink-0 animate-spin rounded-full border-[3px] border-white/40 border-t-white" /> : <Icon name={listen.playing ? "pause" : "play"} />}
        {listen.playing ? t("Pausa", "Pause") : t("Lyssna", "Listen")}
      </button>
      <button onClick={() => switchMode("recite", true)} className="btn-outline min-w-0 flex-1">
        <Icon name="mic" />
        {t("Läs själv", "Recite")}
      </button>
    </>
  );
}

/** The voice, the pace, repeating, and keeping the surah on the device. */
export function ListenOptions({ surahId, onVoice }: { surahId: number; onVoice: () => void }) {
  const t = useT();
  const { reciter, reciterId } = useReciter();
  const listen = useListen();
  const ayahCount = surahMeta(surahId)!.ayahCount;
  const verse = listen.at.surah === surahId ? listen.at.verse : 1;
  const byVerse = listen.mode !== "file" && (listen.mode === "surah" || hasPerAyahAudio(reciter));
  const repeating = listen.loop && listen.loop.times === null ? "verse" : listen.repeat ? "surah" : "off";
  const setRepeating = (to: "off" | "verse" | "surah") => {
    if (to !== "verse") clearLoop();
    setRepeat(to === "surah");
    if (to === "verse") repeatRange({ surah: surahId, verse }, { surah: surahId, verse }, null);
  };
  return (
    <Group title={t("Lyssna", "Listen")}>
      <button onClick={onVoice} className="flex min-h-[72px] w-full items-center gap-4 py-2 text-left">
        <ReciterAvatar reciter={reciter} size={52} />
        <span className="min-w-0 flex-1">
          <span className="block text-sm text-ink/70">{t("Röst", "Voice")}</span>
          <span className="block truncate text-lg text-ink">{reciter.name}</span>
        </span>
        <Icon name="chevron" />
      </button>
      <Row>
        <div className="flex gap-2">
          <button onClick={enginePrev} className="btn-quiet flex-1 text-base">
            <Icon name="prevTrack" />
            {byVerse ? t("Förra versen", "Last verse") : t("Förra suran", "Last surah")}
          </button>
          <button onClick={engineNext} className="btn-quiet flex-1 text-base">
            {byVerse ? t("Nästa vers", "Next verse") : t("Nästa sura", "Next surah")}
            <Icon name="nextTrack" />
          </button>
        </div>
      </Row>
      <Choices
        legend={t("Hastighet", "Speed")}
        value={listen.rate}
        options={[
          { id: 0.75, label: t("Långsam", "Slow") },
          { id: 1, label: t("Vanlig", "Normal") },
          { id: 1.25, label: t("Snabb", "Fast") },
        ]}
        onChange={setRate}
      />
      <Choices
        legend={t("Upprepa", "Repeat")}
        value={repeating}
        options={[{ id: "off", label: t("Nej", "No") }, ...(byVerse ? [{ id: "verse" as const, label: t(`Vers ${verse}`, `Verse ${verse}`) }] : []), { id: "surah", label: t("Suran", "The surah") }] as { id: "off" | "verse" | "surah"; label: string }[]}
        onChange={setRepeating}
      />
      {byVerse && <RepeatPassage key={surahId} surahId={surahId} ayahCount={ayahCount} current={verse} />}
      <SaveSurah surahId={surahId} reciterId={reciterId} />
    </Group>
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
  const t = useT();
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
    // One long file gives no honest percentage, only that it is under way.
    const pct = progress.total > 1 ? ` ${Math.round((progress.done / progress.total) * 100)} %` : "";
    return (
      <Row>
        <div className="flex items-center gap-3 text-lg">
          <span aria-hidden className="h-6 w-6 shrink-0 animate-spin rounded-full border-[3px] border-ink/15 border-t-emerald-bright" />
          <span className="flex-1">{t(`Sparar suran${pct}`, `Saving the surah${pct}`)}</span>
          <button onClick={() => abort.current?.abort()} className="min-h-12 px-3 text-emerald-bright underline underline-offset-4">
            {t("Avbryt", "Cancel")}
          </button>
        </div>
      </Row>
    );
  }
  if (refused)
    return (
      <Row>
        <p>{t("Den här inspelningen går bara att lyssna på med internet.", "This recording can only be heard with internet.")}</p>
      </Row>
    );
  return (
    <button onClick={done ? remove : start} className="flex min-h-[64px] w-full items-center gap-4 py-3 text-left">
      <span className="min-w-0 flex-1">
        <span className="block text-lg text-ink">{done ? t("Sparad på enheten", "Saved on this device") : t("Spara suran på enheten", "Save the surah on this device")}</span>
        <span className="block text-sm text-ink/70">{done ? t("Tryck för att ta bort den", "Press to remove it") : t("Då går den att lyssna på utan internet", "So it can be heard without internet")}</span>
      </span>
      {done && <Icon name="check" className="h-7 w-7 text-emerald-bright" />}
    </button>
  );
}

/**
 * "Read this part again": pick the verses and how many times, and the Sheikh
 * reads just that stretch, then carries on. One verse = from and to the same.
 */
function RepeatPassage({ surahId, ayahCount, current }: { surahId: number; ayahCount: number; current: number }) {
  const t = useT();
  const [from, setFrom] = useState(current);
  const [to, setTo] = useState(Math.min(ayahCount, current + 2));
  const [times, setTimes] = useState(3);
  const verses = Array.from({ length: ayahCount }, (_, i) => i + 1);
  const box = "mt-1 h-[58px] w-full rounded-2xl border border-ink/40 bg-surface px-3 text-lg text-ink";
  const pick = (label: string, value: number, set: (n: number) => void, options: [number, string][]) => (
    <label className="min-w-0 text-sm text-ink/70">
      {label}
      <select className={box} value={value} onChange={(e) => set(Number(e.target.value))}>
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
  const numbered = verses.map((v): [number, string] => [v, String(v)]);
  return (
    <details className="group">
      <summary className="flex min-h-[64px] cursor-pointer list-none items-center justify-between gap-4 text-lg text-ink [&::-webkit-details-marker]:hidden">
        {t("Upprepa några verser", "Repeat a few verses")}
        <Icon name="down" className="h-7 w-7 transition-transform duration-200 group-open:rotate-180" />
      </summary>
      <div className="grid grid-cols-3 gap-2 pb-4">
        {pick(t("Från vers", "From verse"), from, setFrom, numbered)}
        {pick(t("Till vers", "To verse"), to, setTo, numbered)}
        {pick(t("Gånger", "Times"), times, setTimes, [
          [1, "1"],
          [3, "3"],
          [5, "5"],
          [7, "7"],
          [0, t("Tills jag slutar", "Until I stop")],
        ])}
        <button onClick={() => repeatRange({ surah: surahId, verse: Math.min(from, to) }, { surah: surahId, verse: Math.max(from, to) }, times || null)} className="btn-outline col-span-3">
          <Icon name="play" />
          {t("Lyssna på dem", "Hear them")}
        </button>
      </div>
    </details>
  );
}
