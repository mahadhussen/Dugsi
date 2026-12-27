"use client";

import { useState } from "react";
import { NavIcon } from "../BottomNav";
import { chapterOf, textOf, type Dua } from "@/lib/dua";
import { toggleDua, useDuaTrack, type DuaPlayerState, type DuaTrack } from "@/lib/dua/player";
import { countDua, countKey, useDuaCounts } from "@/lib/dua/counts";
import type { MomentId } from "@/lib/dua/moments";

const LONG = 700;

/** One dua: hear it, read it, count it, keep it. */
export default function DuaCard({
  dua,
  evening = false,
  rep = dua.rep,
  moment,
  startOpen,
  translit,
  translation,
  saved,
  onSave,
  onPlay,
}: {
  dua: Dua;
  evening?: boolean;
  rep?: number;
  /** Set in a moment's list: shows the counter. */
  moment?: MomentId;
  startOpen: boolean;
  translit: boolean;
  translation: boolean;
  saved: boolean;
  onSave: () => void;
  /** Play from here on in the list, instead of this dua alone. */
  onPlay?: () => void;
}) {
  const [open, setOpen] = useState(startOpen);
  const [whole, setWhole] = useState(false);
  const text = textOf(dua, evening);
  const track: DuaTrack = { id: dua.id, evening: evening && !!dua.evening };
  const player = useDuaTrack(track);
  const here = player.track !== null;
  const chapter = chapterOf(dua);
  const guide = dua.kind === "guide";
  const long = text.ar.length > LONG;
  const clipped = long && !whole;
  const times = dua.how ?? (rep > 1 ? `${rep} times` : "");
  const voice = evening && dua.evening ? dua.evening.voice : "own";

  return (
    <article
      id={`dua-${dua.id}`}
      className={`card flex scroll-mt-28 flex-col p-4 transition-colors sm:p-5 ${here ? "border-emerald" : ""}`}
      style={{ contentVisibility: "auto", containIntrinsicSize: open ? "auto 24rem" : "auto 8rem" }}
    >
      <header className="flex items-start gap-3">
        <PlayButton player={player} name={text.name} onClick={() => (here || !onPlay ? toggleDua(track) : onPlay())} />
        <div className="min-w-0 flex-1 self-center">
          <h3 className="text-lg font-extrabold leading-snug text-ink">
            <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="-my-2.5 block w-full py-2.5 text-left">
              {text.name}
            </button>
          </h3>
          <p className="text-sm font-semibold text-ink/70">
            {chapter.title !== text.name ? `${chapter.title}, ` : ""}no. {dua.id}
            {guide ? ", guidance" : ""}
          </p>
        </div>
        <button onClick={onSave} aria-pressed={saved} aria-label={saved ? `Remove ${text.name} from saved` : `Save ${text.name}`} className={`icon-btn -mr-2 -mt-1 ${saved ? "text-gold-soft" : "text-ink/70"}`}>
          <NavIcon name={saved ? "bookmark" : "bookmarkOff"} className="h-6 w-6" />
        </button>
      </header>

      {!open ? (
        text.ar && (
          <button onClick={() => setOpen(true)} className="mt-2 block w-full" aria-label={`Show ${text.name}`}>
            <span lang="ar" dir="rtl" className={`block truncate text-right text-2xl leading-[2] text-ink ${dua.quran ? "font-quran" : "font-arabic"}`}>
              {text.ar.split("\n")[0]}
            </span>
          </button>
        )
      ) : (
        <div className="mt-3 flex flex-1 flex-col gap-3">
          {text.ar && (
            <p
              lang="ar"
              dir="rtl"
              className={`whitespace-pre-line text-ink ${dua.quran ? "font-quran" : "font-arabic"} ${guide ? "text-xl leading-[2.1]" : "text-[1.7rem] leading-[2.15]"} ${clipped ? "line-clamp-5" : ""}`}
            >
              {text.ar}
            </p>
          )}
          {translit && text.tr && (
            <p className={`whitespace-pre-line text-[1.02rem] font-semibold leading-relaxed text-emerald-bright ${clipped ? "line-clamp-3" : ""}`}>{text.tr}</p>
          )}
          {(translation || guide) && <p className={`whitespace-pre-line text-[1.02rem] font-semibold leading-relaxed text-ink/80 ${clipped ? "line-clamp-3" : ""}`}>{text.en}</p>}
          {long && (
            <button onClick={() => setWhole((w) => !w)} className="self-start text-base font-bold text-emerald-bright underline underline-offset-4">
              {whole ? "Show less" : "Show all of it"}
            </button>
          )}
          {dua.note && !clipped && <p className="border-l-4 border-gold/60 pl-3 text-[0.95rem] font-semibold leading-relaxed text-ink/70">{dua.note}</p>}
          {voice === "morning" && <Aside>The recording reads the morning wording. Say it as written here.</Aside>}
          {voice === "both" && <Aside>The recording reads the morning wording first, then what changes in the evening.</Aside>}
          {dua.narrated && <Aside>The recording also reads the narration these words come from.</Aside>}

          <footer className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-2 pt-1">
            {moment && !guide ? <Counter moment={moment} id={dua.id} target={rep} label={times} /> : <span className="text-base font-extrabold text-gold-soft">{times}</span>}
            <ShareButton id={dua.id} text={`${text.ar}\n\n${text.tr}\n\n${text.en}`} title={text.name} />
          </footer>
        </div>
      )}
    </article>
  );
}

function Aside({ children }: { children: React.ReactNode }) {
  return <p className="text-sm font-semibold text-ink/70">{children}</p>;
}

function PlayButton({ player, name, onClick }: { player: DuaPlayerState; name: string; onClick: () => void }) {
  const { playing } = player;
  const loading = playing && player.status === "loading";
  const pct = player.progress * 100;
  return (
    <button
      onClick={onClick}
      aria-label={`${playing ? "Pause" : "Listen to"} ${name}`}
      className="relative grid h-14 w-14 shrink-0 place-items-center rounded-full transition active:scale-95"
      style={{ background: `conic-gradient(#cfae5e ${pct}%, rgb(var(--c-emerald-bright) / 0.18) 0)` }}
    >
      {loading && <span className="absolute inset-0 animate-spin rounded-full border-4 border-transparent border-t-gold" aria-hidden />}
      <span className="grid h-12 w-12 place-items-center rounded-full bg-emerald text-white">
        <NavIcon name={playing ? "pause" : "play"} className="h-7 w-7" />
      </span>
    </button>
  );
}

/** Tap once for each time you have said it. */
function Counter({ moment, id, target, label }: { moment: MomentId; id: number; target: number; label: string }) {
  const n = useDuaCounts()[countKey(moment, id)] ?? 0;
  const done = n >= target;
  return (
    <div className="flex items-center gap-3">
      <button
        onClick={() => countDua(moment, id, target)}
        aria-label={done ? "Said. Tap to start over" : `Said ${n} of ${target}. Tap each time you say it`}
        className={`grid h-12 min-w-[4.75rem] place-items-center rounded-full border-2 px-4 text-lg font-extrabold tabular-nums transition active:scale-95 ${
          done ? "border-emerald bg-emerald text-white" : "border-ink/20 text-ink hover:border-emerald"
        }`}
      >
        {done ? <NavIcon name="check" className="h-6 w-6" /> : target === 1 ? "Said" : `${n} / ${target}`}
      </button>
      {label && <span className="text-base font-extrabold text-gold-soft">{label}</span>}
    </div>
  );
}

function ShareButton({ id, title, text }: { id: number; title: string; text: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = `${window.location.origin}${window.location.pathname}?d=${id}`;
    try {
      if (navigator.share) return await navigator.share({ title, text, url });
      await navigator.clipboard.writeText(`${text}\n\n${url}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* closed without sharing */
    }
  };
  return (
    <button onClick={share} aria-label={`Share ${title}`} className="ml-auto flex h-11 items-center gap-2 rounded-full px-3 text-sm font-bold text-ink/70 transition hover:bg-ink/10 hover:text-ink">
      <NavIcon name={copied ? "check" : "share"} className="h-5 w-5" />
      <span aria-live="polite">{copied ? "Copied" : "Share"}</span>
    </button>
  );
}
