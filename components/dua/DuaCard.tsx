"use client";

import { useState } from "react";
import { Icon } from "../Icon";
import { chapterOf, textOf, type Dua } from "@/lib/dua";
import { toggleDua, useDuaTrack, type DuaTrack } from "@/lib/dua/player";
import { countDua, countKey, useDuaCounts } from "@/lib/dua/counts";
import type { MomentId } from "@/lib/dua/moments";
import { chapterName } from "@/lib/dua/names";
import { useT } from "@/lib/i18n";
import { useSettings } from "@/lib/settings";

const LONG = 700;

/** The counts that are not one number, in Swedish. */
const HOW_SV: Record<string, string> = {
  "Astaghfirullah 3 times, then the rest once": "Astaghfirullah 3 gånger, sedan resten en gång",
  "Bismillah 3 times, then the rest 7 times": "Bismillah 3 gånger, sedan resten 7 gånger",
  "Subhanallah 33, alhamdulillah 33, Allahu akbar 34 times": "Subhanallah 33, alhamdulillah 33, Allahu akbar 34 gånger",
  "The first sentence 3 times, then the rest once": "Första meningen 3 gånger, sedan resten en gång",
  "The first sentence 33 times, then the rest once": "Första meningen 33 gånger, sedan resten en gång",
  "The last tasbih (“subhanal-lahi bukratan wa-aseela”) 3 times": "Sista tasbih (”subhanal-lahi bukratan wa-aseela”) 3 gånger",
};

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
  const t = useT();
  const { lang } = useSettings();
  const [open, setOpen] = useState(startOpen);
  const [whole, setWhole] = useState(false);
  const text = textOf(dua, evening);
  const track: DuaTrack = { id: dua.id, evening: evening && !!dua.evening };
  const player = useDuaTrack(track);
  const here = player.track !== null;
  const loading = player.playing && player.status === "loading";
  const chapter = chapterOf(dua);
  const guide = dua.kind === "guide";
  const long = text.ar.length > LONG;
  const clipped = long && !whole;
  // The book's own name of a dua is English; in Swedish the chapter names it.
  const name = lang === "en" ? text.name : chapterName(chapter, lang);
  // Several duas share a chapter: a screen reader needs the number to tell them apart.
  const spoken = lang === "en" ? name : `${name}, nummer ${dua.id}`;
  const times = dua.how ? (lang === "en" ? dua.how : (HOW_SV[dua.how] ?? dua.how)) : rep > 1 ? t(`${rep} gånger`, `${rep} times`) : "";
  const voice = evening && dua.evening ? dua.evening.voice : "own";
  const font = dua.quran ? "font-quran" : "font-arabic";
  const sub = [
    lang === "en" && chapter.title !== text.name ? `${chapter.title}, no. ${dua.id}` : t(`Nummer ${dua.id}`, `No. ${dua.id}`),
    guide ? t("vägledning", "guidance") : "",
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <article
      id={`dua-${dua.id}`}
      className={`grid min-w-0 scroll-mt-28 grid-cols-1 content-start gap-x-[clamp(24px,3vw,56px)] gap-y-3 border-b border-ink/10 py-6 ${text.ar ? "lg:grid-cols-2 lg:grid-rows-[auto_1fr]" : ""} ${here ? "-mx-3 bg-paper-deep px-3" : ""}`}
      style={{ contentVisibility: "auto", containIntrinsicSize: open ? "auto 30rem" : "auto 14rem" }}
    >
      <header className="min-w-0 lg:col-start-1 lg:row-start-1">
        <h3 className="text-lg font-semibold leading-snug text-ink">
          <button onClick={() => setOpen((o) => !o)} aria-expanded={open} className="press flex min-h-12 w-full items-center justify-between gap-3 text-left">
            <span className="min-w-0">{name}</span>
            <Icon name="down" className={`h-6 w-6 text-ink/70 ${open ? "rotate-180" : ""}`} />
          </button>
        </h3>
        <p className="text-sm text-ink/70">{sub}</p>
      </header>

      {text.ar &&
        (open ? (
          <p
            lang="ar"
            dir="rtl"
            className={`min-w-0 self-start whitespace-pre-line text-right text-[30px] leading-[2] text-ink lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:text-[38px] ${font} ${clipped ? "line-clamp-5" : ""}`}
          >
            {text.ar}
          </p>
        ) : (
          <button onClick={() => setOpen(true)} className="press block min-h-12 w-full min-w-0 self-start lg:col-start-2 lg:row-span-2 lg:row-start-1" aria-label={t(`Visa ${spoken}`, `Show ${spoken}`)}>
            <span lang="ar" dir="rtl" className={`block truncate text-right text-[30px] leading-[2] text-ink lg:text-[38px] ${font}`}>
              {text.ar.split("\n")[0]}
            </span>
          </button>
        ))}

      <div className="flex min-w-0 flex-col items-start gap-3 lg:col-start-1 lg:row-start-2">
        {open && (
          <>
            {translit && text.tr && <p className={`whitespace-pre-line text-lg leading-relaxed text-ink/70 ${clipped ? "line-clamp-3" : ""}`}>{text.tr}</p>}
            {(translation || guide) && (
              <p lang="en" className={`whitespace-pre-line text-[19px] leading-relaxed text-ink lg:text-[20px] ${clipped ? "line-clamp-3" : ""}`}>
                {text.en}
              </p>
            )}
            {long && (
              <button onClick={() => setWhole((w) => !w)} aria-expanded={whole} className="press min-h-12 text-base text-emerald-bright underline underline-offset-4">
                {whole ? t("Visa mindre", "Show less") : t("Visa hela", "Show all of it")}
              </button>
            )}
            {voice === "morning" && <Aside>{t("Inspelningen läser morgonens ord. Säg som det står här.", "The recording reads the morning wording. Say it as written here.")}</Aside>}
            {times && <p className="text-base text-emerald-bright">{times}</p>}
          </>
        )}

        <div className="flex w-full flex-wrap items-center gap-2">
          <button
            onClick={() => (here || !onPlay ? toggleDua(track) : onPlay())}
            aria-label={player.playing ? t(`Pausa ${spoken}`, `Pause ${spoken}`) : t(`Lyssna på ${spoken}`, `Listen to ${spoken}`)}
            className="btn-primary min-h-[52px] px-4"
          >
            <Icon name={player.playing ? "pause" : "play"} className="h-6 w-6" />
            {loading ? t("Hämtar", "Loading") : player.playing ? t("Pausa", "Pause") : t("Lyssna", "Listen")}
          </button>
          {open && moment && !guide && <Counter moment={moment} id={dua.id} target={rep} />}
          <button onClick={onSave} aria-pressed={saved} aria-label={saved ? t(`Ta bort ${spoken} från sparade`, `Remove ${spoken} from saved`) : t(`Spara ${spoken}`, `Save ${spoken}`)} className={`btn-quiet min-h-[52px] px-4 ${saved ? "bg-paper-deep text-emerald-bright" : ""}`}>
            <Icon name={saved ? "bookmark" : "bookmarkOff"} className="h-6 w-6" />
            {saved ? t("Sparad", "Saved") : t("Spara", "Save")}
          </button>
        </div>

        {open && (
          <details className="w-full">
            <summary className="press inline-flex min-h-12 cursor-pointer list-none items-center gap-2 text-base text-emerald-bright [&::-webkit-details-marker]:hidden">
              <Icon name="more" className="h-6 w-6" />
              {t("Mer", "More")}
            </summary>
            <div className="flex flex-col items-start gap-2 pb-1 pt-1">
              {lang !== "en" && <Aside>Ur Hisn al-Muslim.</Aside>}
              {voice === "both" && <Aside>{t("Inspelningen läser först morgonens ord, sedan det som ändras på kvällen.", "The recording reads the morning wording first, then what changes in the evening.")}</Aside>}
              {dua.narrated && <Aside>{t("Inspelningen läser också berättelsen som orden kommer från.", "The recording also reads the narration these words come from.")}</Aside>}
              {dua.note && (
                <>
                  {lang !== "en" && <Aside>Förklaringen finns bara på engelska.</Aside>}
                  <p lang="en" className="text-base leading-relaxed text-ink/70">
                    {dua.note}
                  </p>
                </>
              )}
              <ShareButton id={dua.id} text={`${text.ar}\n\n${text.tr}\n\n${text.en}`} title={name} />
            </div>
          </details>
        )}
      </div>
    </article>
  );
}

function Aside({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-ink/70">{children}</p>;
}

/** Tap once for each time you have said it. */
function Counter({ moment, id, target }: { moment: MomentId; id: number; target: number }) {
  const t = useT();
  const n = useDuaCounts()[countKey(moment, id)] ?? 0;
  const done = n >= target;
  return (
    <button
      onClick={() => countDua(moment, id, target)}
      aria-label={done ? t("Klar. Tryck för att börja om", "Said. Tap to start over") : t(`Läst ${n} av ${target}. Tryck varje gång du har läst`, `Said ${n} of ${target}. Tap each time you say it`)}
      className={`min-h-[52px] px-4 tabular-nums ${done ? "btn-primary" : "btn-outline"}`}
    >
      <Icon name={done ? "check" : "plus"} className="h-6 w-6" />
      {done ? t("Klar", "Done") : target === 1 ? t("Jag har läst", "I have said it") : t(`Läst ${n} av ${target}`, `Said ${n} of ${target}`)}
    </button>
  );
}

function ShareButton({ id, title, text }: { id: number; title: string; text: string }) {
  const t = useT();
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
    <button onClick={share} aria-label={t(`Dela ${title}`, `Share ${title}`)} className="btn-quiet min-h-[52px] px-4">
      <Icon name={copied ? "check" : "share"} className="h-6 w-6" />
      <span aria-live="polite">{copied ? t("Kopierad", "Copied") : t("Dela", "Share")}</span>
    </button>
  );
}
