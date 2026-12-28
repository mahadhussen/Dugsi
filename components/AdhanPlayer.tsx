"use client";

import { useEffect, useRef, useState } from "react";
import { claimSound } from "@/lib/sound-focus";
import { useT } from "@/lib/i18n";
import { Icon } from "./Icon";
import { ADHANS, DEFAULT_ADHAN_ID, getAdhan } from "@/lib/adhan-audio";

const STORAGE_KEY = "dugsi:adhan";

/** Listen to the call to prayer: pick a böneutropare and press play. The choice
 *  is remembered on the device. Manual playback — a web app can't reliably sound
 *  the adhan on its own while closed, so this is a "play when you want" player. */
export default function AdhanPlayer() {
  const t = useT();
  const [id, setId] = useState(DEFAULT_ADHAN_ID);
  const [playing, setPlaying] = useState(false);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Remembered choice.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && getAdhan(saved).id === saved) setId(saved);
    } catch {
      // storage disabled — keep default
    }
  }, []);

  // One audio element, wired once.
  useEffect(() => {
    const a = new Audio();
    const stop = () => a.pause();
    a.preload = "none";
    a.onplay = () => {
      claimSound(stop);
      setPlaying(true);
    };
    a.onpause = () => setPlaying(false);
    a.onended = () => setPlaying(false);
    a.onplaying = () => setStatus("idle");
    a.onerror = () => {
      setStatus("error");
      setPlaying(false);
    };
    audioRef.current = a;
    return () => {
      a.pause();
      audioRef.current = null;
    };
  }, []);

  const select = (newId: string) => {
    setId(newId);
    try {
      localStorage.setItem(STORAGE_KEY, newId);
    } catch {
      // ignore
    }
    const a = audioRef.current;
    if (a && !a.paused) {
      // Switch voice immediately if one is already playing.
      a.pause();
      a.src = getAdhan(newId).url;
      setStatus("loading");
      void a.play().catch(() => setStatus("error"));
    }
  };

  const toggle = () => {
    const a = audioRef.current;
    if (!a) return;
    if (!a.paused) {
      a.pause();
      return;
    }
    const url = getAdhan(id).url;
    if (a.src !== url) a.src = url;
    setStatus("loading");
    void a.play().catch(() => setStatus("error"));
  };

  const current = getAdhan(id);

  return (
    <section aria-label={t("Böneutrop", "Adhan")}>
      <div className="flex min-h-[76px] items-center gap-4 border-b border-ink/10 py-3">
        <button onClick={toggle} aria-label={playing ? t("Stoppa böneutropet", "Stop the adhan") : t("Spela böneutropet", "Play the adhan")} className="press grid h-14 w-14 shrink-0 place-items-center rounded-full bg-emerald text-white">
          {status === "loading" ? <span className="h-6 w-6 animate-spin rounded-full border-[3px] border-white/40 border-t-white" /> : <Icon name={playing ? "pause" : "play"} />}
        </button>
        <div className="min-w-0 flex-1">
          <h2 className="text-[19px] text-ink">{t("Böneutrop", "The call to prayer")}</h2>
          <p role="status" className={`text-sm ${status === "error" ? "text-bad" : "text-ink/70"}`}>
            {status === "error" ? t("Gick inte att spela. Kontrollera internet och försök igen.", "Could not play. Check the internet and try again.") : t("Lyssna när du vill", "Listen whenever you like")}
          </p>
        </div>
      </div>
      <div role="group" aria-label={t("Röst", "Voice")} className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
        {ADHANS.map((a, i) => (
          <button key={a.id} onClick={() => select(a.id)} aria-pressed={a.id === id} className="choice">
            {t("Röst", "Voice")} {i + 1}
          </button>
        ))}
      </div>
      <p className="mt-3 text-sm text-ink/70">
        {t("Appen kan inte ropa av sig själv när den är stängd. Här spelar du utropet när du vill.", "The app cannot sound the call by itself while it is closed. Play it here whenever you like.")}
      </p>
    </section>
  );
}
