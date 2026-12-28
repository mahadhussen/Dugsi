"use client";

import { Icon } from "../Icon";
import { chapterOf, getDua, textOf } from "@/lib/dua";
import { chapterName } from "@/lib/dua/names";
import { RATES, nextDua, previousDua, setDuaLoop, setDuaRate, stopDua, toggleDuaPlayback, useDuaPlayer } from "@/lib/dua/player";
import { localeOf, useT } from "@/lib/i18n";
import { useSettings } from "@/lib/settings";

/** What is being read right now, with the few controls a listener needs. */
export default function DuaPlayerBar({ onShow }: { onShow: (id: number) => void }) {
  const t = useT();
  const { lang } = useSettings();
  const p = useDuaPlayer();
  const dua = p.track && getDua(p.track.id);
  if (!p.track || !dua) return null;
  const name = lang === "en" ? textOf(dua, p.track.evening).name : chapterName(chapterOf(dua), lang);
  const many = p.of > 1;
  const rate = RATES[(RATES.indexOf(p.rate) + 1) % RATES.length];
  const say = (r: number) => r.toLocaleString(localeOf(lang));
  return (
    <div role="region" aria-label={t("Spelare", "Player")} className="dua-player enter fixed inset-x-0 bottom-[var(--dock)] z-30 border-t border-ink/10 bg-shell px-[var(--gutter)]">
      <span className="absolute inset-x-0 top-0 h-[3px] origin-left bg-emerald-bright" style={{ transform: `scaleX(${p.progress})` }} aria-hidden />
      <div className="flex flex-wrap items-center justify-between gap-x-2 py-1.5 sm:flex-nowrap sm:py-2 [@media(max-height:480px)]:py-1">
        <button onClick={() => onShow(dua.id)} className="press min-h-12 min-w-0 flex-1 text-left">
          <span className="block truncate text-lg font-semibold leading-snug text-ink">{name}</span>
          <span className="block truncate text-sm text-ink/70" aria-live="polite">
            {p.status === "error"
              ? t("Ljudet gick inte att hämta. Tryck på spela igen.", "Could not load the sound. Press play to try again.")
              : p.playing && p.status === "loading"
                ? t("Hämtar ljudet", "Loading the sound")
                : many
                  ? t(`${p.at + 1} av ${p.of}`, `${p.at + 1} of ${p.of}`)
                  : p.loop
                    ? t("Upprepas", "Repeating")
                    : "Hisn al-Muslim"}
          </span>
        </button>
        {/* On a phone the controls have a row of their own, under the name. */}
        <div className="order-1 flex w-full items-center justify-center gap-x-1 sm:order-none sm:w-auto sm:gap-2">
          <button onClick={() => setDuaRate(rate)} aria-label={t(`Hastighet ${say(p.rate)}. Byt till ${say(rate)}`, `Speed ${say(p.rate)}. Change to ${say(rate)}`)} className={`press h-12 w-14 shrink-0 rounded-xl text-base tabular-nums ${p.rate !== 1 ? "bg-paper-deep font-semibold text-emerald-bright" : "text-ink/70"}`}>
            {say(p.rate)}x
          </button>
          <button onClick={() => setDuaLoop(!p.loop)} aria-pressed={p.loop} aria-label={t("Upprepa duan", "Repeat this dua")} className={`icon-btn ${p.loop ? "bg-paper-deep text-emerald-bright" : "text-ink/70"}`}>
            <Icon name="repeat" />
          </button>
          {many && (
            <button onClick={previousDua} aria-label={t("Förra duan", "Previous dua")} className="icon-btn">
              <Icon name="prevTrack" />
            </button>
          )}
          <button onClick={toggleDuaPlayback} aria-label={p.playing ? t("Pausa", "Pause") : t("Spela", "Play")} className="press grid h-14 w-14 shrink-0 place-items-center rounded-full bg-emerald text-white">
            <Icon name={p.playing ? "pause" : "play"} className="h-8 w-8" />
          </button>
          {many && (
            <button onClick={nextDua} disabled={p.at + 1 >= p.of} aria-label={t("Nästa dua", "Next dua")} className="icon-btn">
              <Icon name="nextTrack" />
            </button>
          )}
        </div>
        <button onClick={stopDua} aria-label={t("Stäng spelaren", "Close the player")} className="icon-btn text-ink/70">
          <Icon name="close" />
        </button>
      </div>
    </div>
  );
}
