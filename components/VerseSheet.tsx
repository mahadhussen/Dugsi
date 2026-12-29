"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import ColourNotes from "./ColourNotes";
import Sheet from "./Sheet";
import ShareVerse from "./ShareVerse";
import { Icon, type IconName } from "./Icon";
import { loadSurah, surahMeta } from "@/lib/quran";
import { pageOf } from "@/lib/quran/layout";
import { TRANSLATIONS } from "@/lib/quran/translations";
import type { Word } from "@/lib/quran/types";
import { copyText, loadVerse, nextVerse, previousVerse, tafsirUrl, verseReference, type VerseContent } from "@/lib/quran/verse-text";
import { pause, repeatRange, seek, setReciter as setListenReciter, useListen, type Ref } from "@/lib/listen-engine";
import { hasSurahTiming } from "@/lib/listen/surah-timing";
import { hasPerAyahAudio } from "@/lib/audio-quran";
import { useReciter } from "@/lib/reciter-store";
import { stopVerse } from "@/lib/verse-player";
import { setReading, useReading } from "@/lib/reading-store";
import { useSettings, updateSettings } from "@/lib/settings";
import { toggleBookmark, useBookmarks } from "@/lib/bookmarks";
import { useT } from "@/lib/i18n";
import { useAuth } from "@/lib/supabase/AuthProvider";

function parseSv(el: Element | null | undefined): Ref | null {
  const [surah, verse] = (el?.getAttribute("data-sv") ?? "").split(":").map(Number);
  return surah > 0 && verse > 0 ? { surah, verse } : null;
}

/**
 * Tap a word on the page and the verse opens: what it says, what it means and
 * what can be done with it. The verse's end marker keeps its own job (play).
 * With a keyboard: focus a verse marker and press Shift+Enter.
 *
 * `disabled` keeps it shut, for while the reader is recording.
 */
export default function VerseSheet({ disabled = false }: { disabled?: boolean }) {
  const [at, setAt] = useState<Ref | null>(null);
  const close = useCallback(() => setAt(null), []);

  useEffect(() => {
    if (disabled) {
      setAt(null);
      return;
    }
    // A tap that only lets go of marked text must not open anything.
    let wasMarked = false;
    const marked = () => {
      const sel = document.getSelection();
      return !!sel && !sel.isCollapsed;
    };
    const onDown = () => {
      wasMarked = marked();
    };
    // Capture: a hidden word opens itself on this same click, so look first.
    const onClick = (e: MouseEvent) => {
      const el = e.target instanceof Element ? e.target : null;
      if (!el || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || wasMarked || marked()) return;
      if (el.closest(".ayah-marker, .word-mask, button, a, input, select, textarea, label, summary, [role=button]")) return;
      const tagged = el.closest("[data-sv]");
      const ref = parseSv(tagged);
      if (!ref) return;
      // Memorising: a verse with words still hidden must not be given away.
      const sv = `${ref.surah}:${ref.verse}`;
      if (document.querySelector(`[data-sv="${sv}"] .word-mask, .word-mask[data-sv="${sv}"]`)) return;
      setAt(ref);
    };
    const onKey = (e: KeyboardEvent) => {
      if (!((e.key === "Enter" && e.shiftKey) || e.key === "ContextMenu")) return;
      const marker = e.target instanceof Element ? e.target.closest(".ayah-marker") : null;
      // On the printed pages the marker is inside the verse; otherwise it follows it.
      const ref = marker && parseSv(marker.closest("[data-sv]") ?? marker.previousElementSibling);
      if (!ref) return;
      e.preventDefault();
      setAt(ref);
    };
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [disabled]);

  const { play, stopPill } = useVersePlayback();

  return (
    <>
      {/* A hand over the words; iPhones also want it before they send a tap on. */}
      {!disabled && <style>{".mushaf [data-sv]{cursor:pointer}"}</style>}
      {stopPill}
      {at && !disabled && <OpenVerse at={at} go={setAt} close={close} play={play} />}
    </>
  );
}

type Play = (at: Ref, how: "from" | "thrice") => void;

/** Starting the Sheikh from the sheet, in either way of using the page. */
function useVersePlayback(): { play: Play; stopPill: React.ReactNode } {
  const t = useT();
  const reading = useReading();
  const listen = useListen();
  const { reciterId } = useReciter();
  // What was started here while reciting, where there is no player to stop it.
  const [started, setStarted] = useState<Ref | null>(null);
  // To be picked up again once the listening player has opened.
  const [waiting, setWaiting] = useState<Ref | null>(null);

  // The player lines itself up with the page as it opens, so the verse is asked
  // for once more after that. It then takes the page to its surah by itself.
  useEffect(() => {
    if (!waiting || reading.mode !== "listen") return;
    const t = setTimeout(() => {
      seek(waiting, true);
      setWaiting(null);
    }, 0);
    return () => clearTimeout(t);
  }, [waiting, reading.mode]);

  // Once it has been heard and has fallen silent, the pill has done its job.
  const heard = useRef(false);
  useEffect(() => {
    if (listen.playing) heard.current = true;
    else if (heard.current) {
      heard.current = false;
      setStarted(null);
    }
  }, [listen.playing]);

  const play: Play = (at, how) => {
    stopVerse();
    setListenReciter(reciterId);
    // Called straight from the tap: an iPhone only starts sound from one.
    if (how === "thrice") {
      repeatRange(at, at, 3, "stop");
      setStarted(at);
      return;
    }
    seek(at, true);
    if (reading.mode === "listen") return;
    setReading({ mode: "listen", verse: at.surah === reading.surah ? at.verse : undefined });
    setWaiting(at);
  };

  const stopPill =
    started && listen.playing && reading.mode === "recite" ? (
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--dock)+5.5rem)] z-40 flex justify-center px-3">
        <button
          onClick={() => {
            pause();
            setStarted(null);
          }}
          className="pointer-events-auto btn-outline bg-surface"
        >
          <Icon name="pause" className="h-5 w-5" />
          {t("Stoppa", "Stop")} {verseReference(started.surah, started.verse)}
        </button>
      </div>
    ) : null;

  return { play, stopPill };
}

/** The words of a verse with their rules; the sheet does well without them. */
function useVerseWords(surah: number, verse: number): Word[] | null {
  const [got, setGot] = useState<{ at: string; words: Word[] } | null>(null);
  const at = `${surah}:${verse}`;
  useEffect(() => {
    let cancelled = false;
    loadSurah(surah)
      .then((s) => !cancelled && setGot({ at, words: s.ayat[verse - 1]?.words ?? [] }))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [surah, verse, at]);
  return got?.at === at ? got.words : null;
}

function OpenVerse({ at, go, close, play }: { at: Ref; go: (at: Ref) => void; close: () => void; play: Play }) {
  const { surah, verse } = at;
  const meta = surahMeta(surah)!;
  const t = useT();
  const settings = useSettings();
  const lang = settings.translationLang;
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const { reciter } = useReciter();
  const saved = useBookmarks().some((b) => b.surah === surah && b.verse === verse);
  const [loaded, setLoaded] = useState<VerseContent | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [sharing, setSharing] = useState(false);
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  const content = loaded && loaded.surah === surah && loaded.verse === verse && loaded.lang === lang ? loaded : null;
  const words = useVerseWords(surah, verse);
  // Some Sheikhs exist only as whole surahs, with no way to find a verse.
  const byVerse = hasPerAyahAudio(reciter) || hasSurahTiming(reciter.id);
  const previous = previousVerse(at);
  const next = nextVerse(at);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    loadVerse(surah, verse, lang)
      .then((c) => !cancelled && setLoaded(c))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [surah, verse, lang, attempt]);

  // The keyboard goes into the sheet, and back to where it was afterwards.
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    return () => before?.focus?.({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (!sharing) body.current?.focus({ preventScroll: true });
  }, [sharing]);
  useEffect(() => {
    body.current?.scrollTo({ top: 0 });
    setCopied(null);
  }, [surah, verse]);

  const copy = () => {
    if (!content) return;
    const done = (how: "yes" | "no") => {
      setCopied(how);
      setTimeout(() => setCopied(null), 2500);
    };
    if (!navigator.clipboard) return done("no");
    navigator.clipboard.writeText(copyText(content)).then(
      () => done("yes"),
      () => done("no"),
    );
  };

  const recite = () => {
    pause();
    stopVerse();
    // Surahs of up to ten verses have no ranges: open the surah at the verse.
    setReading(
      meta.ayahCount > 10
        ? { surah, range: { from: verse, to: verse }, verse: undefined, mode: "recite" }
        : { surah, range: null, verse, mode: "recite" },
    );
    close();
    window.scrollTo({ top: 0 });
  };

  return (
    <Sheet title={verseReference(surah, verse)} onClose={close}>
      {sharing && content ? (
        <ShareVerse verse={content} onBack={() => setSharing(false)} />
      ) : (
        <>
          {/* Focused only to take the keyboard in: no ring around the whole text. */}
          <div ref={body} tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto px-4 py-3" style={{ outline: "none" }}>
            <p className="text-center text-base text-ink/70">
              <span lang="ar" dir="rtl" className="font-arabic text-xl">
                سورة {meta.nameArabic}
              </span>
              <span className="ml-3">
                {t("Sida", "Page")} {pageOf(surah, verse)}
              </span>
            </p>

            {content ? (
              <>
                <p lang="ar" dir="rtl" className={`mt-3 text-center font-quran text-ink ${content.arabic.length > 200 ? "text-[1.7rem] leading-[2.2]" : "text-[2rem] leading-[2.3]"}`}>
                  {content.arabic}
                </p>
                {content.translit && <p className="mt-3 text-lg italic leading-relaxed text-ink/70">{content.translit}</p>}
                <p lang={lang} className="mt-3 whitespace-pre-wrap text-[1.2rem] leading-relaxed text-ink">
                  {content.translation}
                </p>
                <p className="mt-1 text-sm font-normal text-ink/70">{content.by}</p>
                {content.notes && (
                  <p lang={lang} className="mt-3 whitespace-pre-wrap text-base leading-relaxed text-ink/70">
                    {content.notes}
                  </p>
                )}
                {words && (
                  <div className="-mx-3 mt-6">
                    <ColourNotes key={`${surah}:${verse}`} words={words} title={t("Så läser du orden", "How to read the words")} deep />
                  </div>
                )}
              </>
            ) : failed ? (
              <div className="py-8 text-center">
                <p className="text-lg text-ink">{t("Versen gick inte att hämta. Kontrollera internet.", "The verse could not be fetched. Check the internet.")}</p>
                <button onClick={() => setAttempt((a) => a + 1)} className="btn-quiet mt-2">
                  {t("Försök igen", "Try again")}
                </button>
              </div>
            ) : (
              <div className="flex justify-center py-12" aria-busy="true">
                <span className="h-8 w-8 animate-spin rounded-full border-[3px] border-emerald-bright border-t-transparent" />
              </div>
            )}

            <fieldset className="mt-4">
              <legend className="sr-only">{t("Betydelsens språk", "Language of the meaning")}</legend>
              <div className="grid grid-cols-3 gap-2">
                {TRANSLATIONS.map((x) => (
                  <button key={x.id} type="button" role="radio" aria-checked={lang === x.id} lang={x.id} onClick={() => updateSettings({ translationLang: x.id }, userId)} className="choice">
                    {x.label}
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <Action
                icon="repeat"
                label={t("Tre gånger", "Three times")}
                disabled={!byVerse}
                onClick={() => {
                  play(at, "thrice");
                  close();
                }}
              />
              <Action icon={saved ? "bookmark" : "bookmarkOff"} label={saved ? t("Sparad", "Saved") : t("Spara", "Save")} pressed={saved} onClick={() => toggleBookmark(surah, verse, userId)} />
              <Action icon={copied === "yes" ? "check" : undefined} label={copied === "yes" ? t("Kopierad", "Copied") : copied === "no" ? t("Gick inte", "Could not copy") : t("Kopiera", "Copy")} disabled={!content} onClick={copy} />
              <Action icon="share" label={t("Dela", "Share")} disabled={!content} onClick={() => setSharing(true)} />
              <Action icon="mic" label={t("Läs versen själv", "Recite this verse")} onClick={recite} wide />
            </div>
            <p role="status" className="sr-only">
              {copied === "yes" ? t("Kopierad", "Copied") : copied === "no" ? t("Det gick inte att kopiera", "Could not copy") : ""}
            </p>
            {!byVerse && <p className="mt-2 text-sm font-normal text-ink/70">{t(`${reciter.name} finns bara som hela suror. Välj en annan röst för att höra en enda vers.`, `${reciter.name} is recorded as whole surahs only. Choose another voice to hear a single verse.`)}</p>}

            <a href={tafsirUrl(surah, verse)} target="_blank" rel="noopener noreferrer" className="mt-3 flex min-h-[3rem] flex-col items-center justify-center rounded-2xl px-3 py-2 text-center">
              <span className="text-base font-semibold text-emerald-bright underline underline-offset-4">{t("Förklaring på quran.com", "Tafsir on quran.com")}</span>
              <span className="text-sm font-normal text-ink/70">{t("Tafsir Ibn Kathir på engelska. Öppnas i en ny flik.", "Ibn Kathir, in English. Opens in a new tab.")}</span>
            </a>
          </div>

          {/* Always in reach, however long the verse is. */}
          <nav aria-label={t("Vers", "Verse")} className="flex gap-2 border-t border-ink/10 p-3">
            <button onClick={() => previous && go(previous)} disabled={!previous} aria-label={t("Förra versen", "Previous verse")} className="btn-quiet px-3">
              <Icon name="chevron" className="h-6 w-6 rotate-180" />
            </button>
            <button
              onClick={() => {
                play(at, "from");
                close();
              }}
              disabled={!byVerse}
              className="btn-primary min-w-0 flex-1 whitespace-nowrap px-2 max-[374px]:gap-1 max-[374px]:text-base"
            >
              <Icon name="play" className="h-6 w-6 shrink-0 max-[350px]:hidden" />
              {t("Lyssna härifrån", "Listen from here")}
            </button>
            <button onClick={() => next && go(next)} disabled={!next} aria-label={t("Nästa vers", "Next verse")} className="btn-quiet px-3">
              <Icon name="chevron" className="h-6 w-6" />
            </button>
          </nav>
        </>
      )}
    </Sheet>
  );
}

function Action({ icon, label, onClick, disabled, pressed, wide }: { icon?: IconName; label: string; onClick: () => void; disabled?: boolean; pressed?: boolean; wide?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled} aria-pressed={pressed} className={`btn-quiet px-2 text-base ${pressed ? "border-emerald text-emerald-bright" : ""} ${wide ? "col-span-2" : ""}`}>
      {icon && <Icon name={icon} className="h-5 w-5 shrink-0" />}
      {label}
    </button>
  );
}
