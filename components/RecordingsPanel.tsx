"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { localeOf, useT } from "@/lib/i18n";
import { listRecordings, deleteRecording, type StoredRecording } from "@/lib/recordings";
import { surahMeta } from "@/lib/quran";
import { useSettings } from "@/lib/settings";
import { Icon } from "./Icon";

/** Your own recordings, kept only on this device: play back, slow down,
 *  download, delete. */
export default function RecordingsPanel() {
  const t = useT();
  const { lang } = useSettings();
  const [recs, setRecs] = useState<StoredRecording[] | null>(null);
  const [playing, setPlaying] = useState<number | null>(null);
  const [rate, setRate] = useState(1);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);

  const refresh = () => void listRecordings().then(setRecs);
  useEffect(() => {
    refresh();
    return () => stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stop = () => {
    audioRef.current?.pause();
    audioRef.current = null;
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setPlaying(null);
  };

  const play = (r: StoredRecording) => {
    if (playing === r.surah) return stop();
    stop();
    const url = URL.createObjectURL(r.blob);
    urlRef.current = url;
    const a = new Audio(url);
    a.playbackRate = rate;
    a.onended = () => stop();
    a.onerror = () => stop();
    audioRef.current = a;
    setPlaying(r.surah);
    void a.play().catch(() => stop());
  };

  const changeRate = (v: number) => {
    setRate(v);
    if (audioRef.current) audioRef.current.playbackRate = v;
  };

  const download = (r: StoredRecording) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(r.blob);
    const ext = r.blob.type.includes("mp4") ? "m4a" : r.blob.type.includes("ogg") ? "ogg" : "webm";
    a.download = `dugsi-surah-${r.surah}-${new Date(r.createdAt).toISOString().slice(0, 10)}.${ext}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };

  const remove = async (r: StoredRecording) => {
    const name = surahMeta(r.surah)?.transliteration ?? "Sura " + r.surah;
    if (!window.confirm(t(`Ta bort din inspelning av ${name}?`, `Delete your recording of ${name}?`))) return;
    if (playing === r.surah) stop();
    await deleteRecording(r.surah);
    refresh();
  };

  if (!recs) return <p className="text-sm text-ink/70">{t("Hämtar…", "Loading…")}</p>;
  if (recs.length === 0) {
    return (
      <p className="text-[18px] text-ink/70">
        {t(
          "Inga inspelningar på den här enheten än. Varje gång du läser själv spelas det in, så att du kan lyssna efteråt. Ljudet lämnar aldrig din enhet.",
          "No recordings on this device yet. Every recitation is recorded so you can listen back. Your audio never leaves your device.",
        )}
      </p>
    );
  }
  const total = recs.reduce((a, r) => a + r.blob.size, 0);
  const mb = (bytes: number) => (bytes / 1024 / 1024).toLocaleString(localeOf(lang), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const button = "choice min-h-12 px-3";

  return (
    <div>
      <p className="text-sm text-ink/70">
        {recs.length} {t(recs.length > 1 ? "inspelningar" : "inspelning", recs.length > 1 ? "recordings" : "recording")} · {mb(total)} MB{" "}
        {t("på den här enheten. Den senaste för varje sura sparas.", "on this device. The latest for each surah is kept.")}
      </p>
      <div className="my-3 flex flex-wrap items-center gap-2" role="group" aria-label={t("Uppspelningens fart", "Playback speed")}>
        <span className="text-sm text-ink/70">{t("Fart", "Speed")}</span>
        {(
          [
            [0.75, t("Långsam", "Slow")],
            [1, "Normal"],
            [1.25, t("Snabb", "Fast")],
          ] as const
        ).map(([v, label]) => (
          <button key={v} type="button" onClick={() => changeRate(v)} aria-pressed={rate === v} className={button}>
            {label}
          </button>
        ))}
      </div>
      <ul className="rows">
        {recs.map((r) => {
          const name = surahMeta(r.surah)?.transliteration ?? `Sura ${r.surah}`;
          const words = Object.keys(r.times).length;
          return (
            <li key={r.surah} className="flex min-h-16 flex-col gap-2 border-b border-ink/10 py-3">
              <div className="min-w-0">
                <div className="truncate text-[19px] text-ink">{name}</div>
                <div className="text-sm text-ink/70">
                  {new Date(r.createdAt).toLocaleString(localeOf(lang), { dateStyle: "medium", timeStyle: "short" })} · {mb(r.blob.size)} MB
                  {words > 0 ? ` · ${words} ${t("ord med tid", "words timed")}` : ""}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => play(r)} aria-pressed={playing === r.surah} aria-label={`${playing === r.surah ? t("Stoppa", "Stop") : t("Lyssna på", "Play")} ${name}`} className={`${button} gap-1.5`}>
                  <Icon name={playing === r.surah ? "stop" : "play"} className="h-4 w-4" />
                  {playing === r.surah ? t("Stoppa", "Stop") : t("Lyssna", "Play")}
                </button>
                <Link href={`/quran?surah=${r.surah}`} className={button}>
                  {t("Läs själv", "Recite")}
                </Link>
                <button type="button" onClick={() => download(r)} aria-label={`${t("Spara ljudfilen", "Download")} ${name}`} className={button}>
                  {t("Spara", "Download")}
                </button>
                <button type="button" onClick={() => void remove(r)} aria-label={`${t("Ta bort inspelningen", "Delete recording")} ${name}`} className="press ml-auto flex min-h-12 items-center rounded-xl px-3 text-sm text-bad">
                  {t("Ta bort", "Delete")}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
