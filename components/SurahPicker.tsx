"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { useBookmarks } from "@/lib/bookmarks";
import { useT, type T } from "@/lib/i18n";
import { SURAHS } from "@/lib/quran";
import { pageOf } from "@/lib/quran/layout";
import { JUZ } from "@/lib/quran/juz";
import type { Goto, Range, SearchIndex } from "@/lib/quran/search";
import { TRANSLATIONS, translationOf, type Lang } from "@/lib/quran/translations";
import { useSettings } from "@/lib/settings";
import { Icon } from "./Icon";
import Sheet from "./Sheet";

const PAGE_SIZE = 30;
const SURAHS_SHOWN = 8;
type Tab = "surah" | "juz" | "saved";
type Open = (surah: number, verse?: number) => void;

const nameOf = (surah: number) => SURAHS[surah - 1].transliteration;
const ROW = "press flex min-h-[64px] w-full items-center gap-4 border-b border-ink/10 py-2 text-left focus-visible:-outline-offset-2";

/** Find anything in the Quran: a surah, a verse, a page, a juz or remembered
 *  words. Opened by the `dugsi:open-picker` event from wherever the surah is
 *  shown. */
export default function SurahPicker({ current, onSelect }: { current: number; onSelect: Open }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener("dugsi:open-picker", onOpen);
    return () => window.removeEventListener("dugsi:open-picker", onOpen);
  }, []);

  const t = useT();
  if (!open) return null;
  const close = () => setOpen(false);
  return (
    <Sheet title={t("Sök i Koranen", "Search the Quran")} onClose={close} wide>
      <Finder
        current={current}
        onOpen={(surah, verse) => {
          onSelect(surah, verse);
          close();
        }}
      />
    </Sheet>
  );
}

/**
 * The search itself, fetched when the sheet opens: it shares its spelling rules
 * with the dua search, whose duas the reading page need not carry.
 */
const loadEngine = () => Promise.all([import("@/lib/quran/search"), import("@/lib/quran/find-index")]);
type Engine = Awaited<ReturnType<typeof loadEngine>>;

/** The search, and the index for one language once somebody has typed. */
function useSearch(lang: Lang, wanted: boolean) {
  const [engine, setEngine] = useState<Engine | null>(null);
  const [loaded, setLoaded] = useState<{ lang: Lang; index: SearchIndex } | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    loadEngine()
      .then(async (next) => {
        if (cancelled) return;
        setEngine(next);
        if (!wanted) return;
        const index = await next[1].loadIndex(lang);
        if (!cancelled) setLoaded({ lang, index });
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [lang, wanted, attempt]);
  return { search: engine?.[0] ?? null, index: loaded?.lang === lang ? loaded.index : null, failed, retry: () => setAttempt((n) => n + 1) };
}

/** The list of surahs and the search over it: in a sheet while reading, or as
 *  the page of contents (`page`). */
export function Finder({ current, onOpen, page = false }: { current: number; onOpen: Open; page?: boolean }) {
  const t = useT();
  const tabs: { id: Tab; label: string }[] = [
    { id: "surah", label: t("Suror", "Surahs") },
    { id: "juz", label: "Juz" },
    { id: "saved", label: t("Sparat", "Saved") },
  ];
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<Tab>("surah");
  const [shown, setShown] = useState(PAGE_SIZE);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const toTop = () => (page ? window.scrollTo({ top: 0 }) : list.current?.scrollTo({ top: 0 }));
  // Which translation is searched; the one being read, until another is picked.
  const reading = useSettings().translationLang;
  const [picked, setPicked] = useState<Lang | null>(null);
  const lang = picked ?? reading;

  // Typing stays smooth: the results follow a moment behind.
  const asked = useDeferredValue(query).trim();
  const { search, index, failed, retry } = useSearch(lang, query.trim() !== "");
  const places = useMemo(() => search?.parseGoto(asked) ?? [], [search, asked]);
  const named = useMemo(() => search?.namedVerses(asked) ?? [], [search, asked]);
  const surahs = useMemo(() => (!search || places.length ? [] : search.matchSurahs(asked)), [search, asked, places]);
  const words = asked !== "" && places.length === 0;
  const verses = useMemo(() => (search && index && words ? search.searchVerses(index, asked, shown) : null), [search, index, words, asked, shown]);
  const nothing = words && verses?.total === 0 && surahs.length === 0 && named.length === 0;

  // Enter pressed before the results were in opens the first one when they are.
  const [enter, setEnter] = useState<string | null>(null);
  const answered = asked !== "" && !!search && (!words || !!verses || surahs.length > 0 || named.length > 0);
  useEffect(() => {
    if (enter === null || enter !== asked || !answered) return;
    setEnter(null);
    list.current?.querySelector<HTMLButtonElement>("[data-hit]")?.click();
  }, [enter, asked, answered]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    const hits = Array.from(list.current?.querySelectorAll<HTMLButtonElement>("[data-hit]") ?? []);
    const at = hits.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === "Enter" && e.target === input.current) {
      setEnter(query.trim() || null);
    } else if (e.key === "ArrowDown") {
      hits[Math.min(hits.length - 1, at + 1)]?.focus();
    } else if (e.key === "ArrowUp" && at >= 0) {
      if (at === 0) input.current?.focus();
      else hits[at - 1].focus();
    } else return;
    e.preventDefault();
  };

  return (
    <div className={page ? "" : "flex min-h-0 flex-1 flex-col"} onKeyDown={onKeyDown}>
      <div className={page ? "sticky top-[64px] z-20 bg-shell px-[var(--gutter)] pb-2 lg:top-[77px] lg:flex lg:items-start lg:gap-6 lg:pt-5 [@media(max-height:480px)]:static" : "border-b border-ink/10 p-4"}>
        <div className="relative lg:flex-1">
          <Icon name="search" className="pointer-events-none absolute left-4 top-1/2 h-6 w-6 -translate-y-1/2 text-ink/70" />
          <input
            ref={input}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setEnter(null);
              setShown(PAGE_SIZE);
              toTop();
            }}
            placeholder={t("Sura, vers, sida eller ord", "Surah, verse, page or words")}
            aria-label={t("Sök i Koranen", "Search the Quran")}
            enterKeyHint="search"
            autoComplete="off"
            autoFocus={!page}
            className="h-14 w-full rounded-2xl border border-ink/40 bg-surface pl-[52px] pr-4 text-lg text-ink outline-none placeholder:text-ink/70 focus:border-emerald-bright focus:ring-2 focus:ring-emerald-bright"
          />
        </div>
        {asked === "" && (
          <div role="tablist" aria-label={t("Visa", "Browse")} className="mt-2 flex gap-7 border-b border-ink/10 lg:mt-0">
            {tabs.map((x) => (
              <button
                key={x.id}
                role="tab"
                aria-selected={tab === x.id}
                onClick={() => {
                  setTab(x.id);
                  toTop();
                }}
                className={`-mb-px min-h-[54px] min-w-12 border-b-[3px] px-1 text-lg ${tab === x.id ? "border-emerald-bright font-semibold text-emerald-bright" : "border-transparent text-ink/70"}`}
              >
                {x.label}
              </button>
            ))}
          </div>
        )}
        {words && (
          <div role="group" aria-label={t("Sök i betydelsen på", "Search the meaning in")} className={`mt-2.5 grid grid-cols-3 gap-2 ${page ? "lg:mt-0 lg:min-w-[420px]" : ""}`}>
            {TRANSLATIONS.map((x) => (
              <button
                key={x.id}
                lang={x.id}
                aria-pressed={lang === x.id}
                onClick={() => {
                  setPicked(x.id);
                  setShown(PAGE_SIZE);
                  toTop();
                }}
                className="choice min-h-14"
              >
                {x.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div ref={list} className={page ? "px-[var(--gutter)] pb-10" : "min-h-0 flex-1 overflow-y-auto px-4"}>
        {asked === "" ? (
          tab === "surah" ? (
            <ul className="rows">
              {SURAHS.map((s) => (
                <SurahRow key={s.id} id={s.id} on={s.id === current} onOpen={onOpen} />
              ))}
            </ul>
          ) : tab === "juz" ? (
            <ul className="rows">
              {JUZ.map(([surah, ayah], i) => (
                <li key={i}>
                  <PlaceRow title={`Juz ${i + 1}`} sub={t(`${nameOf(surah)}, vers ${ayah}`, `${nameOf(surah)}, verse ${ayah}`)} place={pageOf(surah, ayah)} onClick={() => onOpen(surah, ayah)} />
                </li>
              ))}
            </ul>
          ) : (
            <Saved onOpen={onOpen} />
          )
        ) : (
          <>
            {(places.length > 0 || named.length > 0) && (
              <Group title={t("Gå till", "Go to")}>
                {places.map((g) => (
                  <li key={g.type}>
                    <PlaceRow {...describe(g, t)} onClick={() => onOpen(g.surah, g.type === "surah" ? undefined : g.ayah)} />
                  </li>
                ))}
                {named.map((n) => (
                  <li key={n.title}>
                    <PlaceRow title={n.title} sub={t(`${nameOf(n.surah)}, vers ${n.ayah}`, `${nameOf(n.surah)}, verse ${n.ayah}`)} onClick={() => onOpen(n.surah, n.ayah)} />
                  </li>
                ))}
              </Group>
            )}
            {surahs.length > 0 && (
              <Group title={t("Suror", "Surahs")}>
                {surahs.slice(0, SURAHS_SHOWN).map((s) => (
                  <SurahRow key={s.id} id={s.id} on={s.id === current} onOpen={onOpen} />
                ))}
              </Group>
            )}
            {words && !index && !failed && <Note>{t("Hämtar Korantexten", "Fetching the Quran text")}</Note>}
            {words && !index && failed && (
              <div role="alert" className="p-6 text-center">
                <p className="text-base font-normal text-ink">{t("Korantexten gick inte att hämta. Kontrollera internet.", "The Quran text could not be fetched. Check the internet.")}</p>
                <button onClick={retry} className="btn-outline mt-3">
                  {t("Försök igen", "Try again")}
                </button>
              </div>
            )}
            {verses && verses.total > 0 && (
              <Group title={verses.total === 1 ? t("1 vers", "1 verse") : t(`${verses.total} verser`, `${verses.total} verses`)} live>
                {verses.hits.map(({ row, arabic, translit, translation }) => (
                  <li key={`${row.surah}:${row.ayah}`}>
                    <button
                      data-hit
                      onClick={() => onOpen(row.surah, row.ayah)}
                      className="block w-full border-b border-ink/10 py-4 text-left focus-visible:-outline-offset-2"
                    >
                      <span className="block text-base font-semibold text-emerald-bright">
                        {nameOf(row.surah)}, {t("vers", "verse")} {row.ayah}
                      </span>
                      <span className="ayah mt-1 block text-right !font-quran text-2xl text-ink" dir="rtl" lang="ar">
                        <Marked text={row.arabic} ranges={arabic} />
                      </span>
                      {translit.length > 0 && row.translit && (
                        <span className="mt-1 block text-base italic text-ink/70">
                          <Marked text={row.translit} ranges={translit} />
                        </span>
                      )}
                      <span className="mt-1 block text-base text-ink" lang={lang}>
                        <Marked text={row.translation} ranges={translation} />
                      </span>
                      {/* The publisher's notes go with their verse. */}
                      {row.notes && (
                        <span className="mt-1 block whitespace-pre-line text-sm text-ink/70" lang={lang}>
                          {row.notes}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </Group>
            )}
            {verses && verses.total > verses.hits.length && (
              <div className="p-3">
                <button onClick={() => setShown((n) => n + PAGE_SIZE)} className="btn-quiet w-full">
                  {t("Visa fler", "Show more")}
                </button>
              </div>
            )}
            {nothing && (
              <Note>
                {t(`Inget hittades för ”${asked}” på arabiska eller ${translationOf(lang).label}. Prova ett annat språk ovanför.`, `Nothing found for “${asked}” in the Arabic or in ${translationOf(lang).label}. Try another language above.`)}
              </Note>
            )}
          </>
        )}
      </div>
      {lang !== "en" && asked !== "" && verses && verses.total > 0 && (
        <p className="border-t border-ink/10 px-4 py-3 text-sm text-ink/70">{t("Översättning", "Translation")}: {translationOf(lang).by}</p>
      )}
    </div>
  );
}

function describe(g: Goto, t: T): { title: string; sub: string } {
  const at = t(`${nameOf(g.surah)}, vers ${g.ayah}`, `${nameOf(g.surah)}, verse ${g.ayah}`);
  switch (g.type) {
    case "surah":
      return { title: t(`Sura ${g.surah}`, `Surah ${g.surah}`), sub: nameOf(g.surah) };
    case "verse":
      return { title: t(`Vers ${g.surah}:${g.ayah}`, `Verse ${g.surah}:${g.ayah}`), sub: nameOf(g.surah) };
    case "page":
      return { title: t(`Sida ${g.page}`, `Page ${g.page}`), sub: at };
    case "juz":
      return { title: `Juz ${g.juz}`, sub: at };
  }
}

function Group({ title, live, children }: { title: string; live?: boolean; children: React.ReactNode }) {
  return (
    <section className="pt-4">
      <h2 aria-live={live ? "polite" : undefined} className="font-serif text-2xl text-ink">
        {title}
      </h2>
      <ul className="rows">{children}</ul>
    </section>
  );
}

function Note({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className="py-10 text-center text-lg text-ink/70">
      {children}
    </p>
  );
}

/** The line of dots that leads the eye to the page number, as in a book. */
const Dots = () => <span aria-hidden className="mb-1.5 hidden min-w-4 flex-1 self-end border-b-2 border-dotted border-ink/25 min-[375px]:block" />;

function PlaceRow({ title, sub, place, onClick }: { title: string; sub: string; place?: number; onClick: () => void }) {
  return (
    <button data-hit onClick={onClick} className={ROW}>
      <span className="min-w-0">
        <span className="block font-serif text-[1.3rem] leading-snug text-ink">{title}</span>
        <span className="block truncate text-sm text-ink/70">{sub}</span>
      </span>
      {place ? (
        <>
          <Dots />
          <PageNo>{place}</PageNo>
        </>
      ) : (
        <Icon name="chevron" className="ml-auto h-6 w-6 shrink-0 text-ink/70" />
      )}
    </button>
  );
}

/** A page number says that it is one: alone it reads as a number of verses. */
function PageNo({ children }: { children: number }) {
  const t = useT();
  return (
    <span className="ml-auto w-[4.4rem] shrink-0 whitespace-nowrap text-right text-sm tabular-nums text-ink/70 min-[375px]:ml-0">
      {t("sida", "page")} {children}
    </span>
  );
}

function SurahRow({ id, on, onOpen }: { id: number; on: boolean; onOpen: Open }) {
  const t = useT();
  const s = SURAHS[id - 1];
  const page = pageOf(id, 1);
  return (
    <li>
      <button data-hit onClick={() => onOpen(s.id)} aria-current={on || undefined} aria-label={t(`Sura ${id}, ${s.transliteration}, ${s.ayahCount} verser, sida ${page}`, `Surah ${id}, ${s.transliteration}, ${s.ayahCount} verses, page ${page}`)} className={ROW}>
        <span className="w-8 shrink-0 text-base tabular-nums text-ink/70">{s.id}</span>
        <span className="min-w-0">
          <span className={`block truncate font-serif text-[1.3rem] leading-snug ${on ? "text-emerald-bright underline decoration-1 underline-offset-[6px]" : "text-ink"}`}>{s.transliteration}</span>
          <span className="block text-sm text-ink/70">{t(`${s.ayahCount} verser`, `${s.ayahCount} verses`)}</span>
        </span>
        <Dots />
        <span className="ml-auto shrink-0 font-arabic text-[1.35rem] leading-none text-ink min-[375px]:ml-0" dir="rtl" lang="ar">
          {s.nameArabic}
        </span>
        <PageNo>{page}</PageNo>
      </button>
    </li>
  );
}

function Saved({ onOpen }: { onOpen: Open }) {
  const t = useT();
  const bookmarks = useBookmarks();
  if (bookmarks.length === 0) return <Note>{t("Inget sparat än. Tryck på en vers när du läser och välj Spara.", "Nothing saved yet. Press a verse while reading and choose Save.")}</Note>;
  return (
    <ul className="rows">
      {bookmarks.map((b) => (
        <li key={`${b.surah}:${b.verse}`}>
          <PlaceRow title={nameOf(b.surah)} sub={t(`Vers ${b.verse}`, `Verse ${b.verse}`)} place={pageOf(b.surah, b.verse)} onClick={() => onOpen(b.surah, b.verse)} />
        </li>
      ))}
    </ul>
  );
}

/** The text exactly as it is, with the found stretches marked. */
function Marked({ text, ranges }: { text: string; ranges: Range[] }) {
  const out: React.ReactNode[] = [];
  let done = 0;
  for (const [start, end] of ranges) {
    out.push(
      text.slice(done, start),
      <mark key={start} className="rounded bg-paper-deep font-semibold text-inherit">
        {text.slice(start, end)}
      </mark>,
    );
    done = end;
  }
  out.push(text.slice(done));
  return <>{out}</>;
}
