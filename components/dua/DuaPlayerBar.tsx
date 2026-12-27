"use client";

import { NavIcon } from "../BottomNav";
import { getDua, textOf } from "@/lib/dua";
import { RATES, nextDua, previousDua, setDuaLoop, setDuaRate, stopDua, toggleDuaPlayback, useDuaPlayer } from "@/lib/dua/player";

/** What is being read right now, with the few controls a listener needs. */
export default function DuaPlayerBar({ onShow }: { onShow: (id: number) => void }) {
  const p = useDuaPlayer();
  const dua = p.track && getDua(p.track.id);
  if (!p.track || !dua) return null;
  const name = textOf(dua, p.track.evening).name;
  const many = p.of > 1;
  const rate = RATES[(RATES.indexOf(p.rate) + 1) % RATES.length];
  return (
    <div role="region" aria-label="Player" className="dua-player animate-in fixed inset-x-0 bottom-[var(--dock)] z-30 px-3 lg:left-[var(--rail)] lg:px-[var(--gutter)]">
      <div className="card relative flex flex-wrap items-center justify-center gap-x-1 overflow-hidden border-emerald/40 px-2 pb-1.5 pt-2.5 sm:flex-nowrap sm:gap-2 sm:py-2">
        <span className="absolute inset-x-0 top-0 h-1 origin-left bg-gold" style={{ transform: `scaleX(${p.progress})` }} aria-hidden />
        <button onClick={() => onShow(dua.id)} className="min-w-0 flex-1 px-2 text-left">
          <span className="block truncate text-base font-extrabold leading-snug text-ink">{name}</span>
          <span className="block truncate text-sm font-semibold text-ink/70" aria-live="polite">
            {p.status === "error" ? "Could not load the sound. Press play to try again." : p.playing && p.status === "loading" ? "Loading the sound" : many ? `${p.at + 1} of ${p.of}` : p.loop ? "Repeating" : "Hisn al-Muslim"}
          </span>
        </button>
        {/* On a phone the controls have a row of their own, under the name. */}
        <div className="order-1 flex w-full items-center justify-center gap-x-1 sm:order-none sm:w-auto sm:gap-2">
          <button onClick={() => setDuaRate(rate)} aria-label={`Speed ${p.rate}. Change to ${rate}`} className={`h-11 w-12 shrink-0 rounded-full text-sm font-extrabold ${p.rate !== 1 ? "bg-gold/20 text-gold-soft" : "text-ink/70 hover:bg-ink/10"}`}>
            {p.rate}×
          </button>
          <button onClick={() => setDuaLoop(!p.loop)} aria-pressed={p.loop} aria-label="Repeat this dua" className={`icon-btn h-11 w-11 ${p.loop ? "bg-gold/20 text-gold-soft" : "text-ink/70"}`}>
            <NavIcon name="repeat" className="h-6 w-6" />
          </button>
          {many && (
            <button onClick={previousDua} aria-label="Previous dua" className="icon-btn h-11 w-11">
              <NavIcon name="prevTrack" className="h-7 w-7" />
            </button>
          )}
          <button onClick={toggleDuaPlayback} aria-label={p.playing ? "Pause" : "Play"} className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-emerald text-white transition active:scale-95">
            <NavIcon name={p.playing ? "pause" : "play"} className="h-8 w-8" />
          </button>
          {many && (
            <button onClick={nextDua} disabled={p.at + 1 >= p.of} aria-label="Next dua" className="icon-btn h-11 w-11 disabled:opacity-30">
              <NavIcon name="nextTrack" className="h-7 w-7" />
            </button>
          )}
        </div>
        <button onClick={stopDua} aria-label="Close the player" className="icon-btn h-11 w-11 text-ink/70">
          <NavIcon name="close" className="h-6 w-6" />
        </button>
      </div>
    </div>
  );
}
