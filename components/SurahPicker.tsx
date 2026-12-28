"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { useBookmarks } from "@/lib/bookmarks";
import { SURAHS } from "@/lib/quran";
import { JUZ } from "@/lib/quran/juz";
import type { Goto, Range, SearchIndex } from "@/lib/quran/search";
import { TRANSLATIONS, translationOf, type Lang } from "@/lib/quran/translations";
import { useSettings } from "@/lib/settings";
import { NavIcon } from "./BottomNav";
import Sheet from "./Sheet";

const PAGE_SIZE = 30;
const SURAHS_SHOWN = 8;
type Tab = "surah" | "juz" | "saved";
const TABS: { id: Tab; label: string }[] = [
  { id: "surah", label: "Surah" },
  { id: "juz", label: "Juz" },
  { id: "saved", label: "Saved" },
];
type Open = (surah: number, verse?: number) => void;

const nameOf = (surah: number) => SURAHS[surah - 1].transliteration;
const ROW = "flex min-h-14 focus-visible:-outline-offset-4 w-full items-center gap-3 border-b border-ink/5 px-4 py-3 text-left transition-colors hover:bg-emerald/10";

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

  if (!open) return null;
  const close = () => setOpen(false);
  return (
    <Sheet title="Find in the Quran" onClose={close} wide>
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

function Finder({ current, onOpen }: { current: number; onOpen: Open }) {
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<Tab>("surah");
  const [shown, setShown] = useState(PAGE_SIZE);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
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
    <div className="flex min-h-0 flex-1 flex-col" onKeyDown={onKeyDown}>
      <div className="border-b-2 border-ink/10 p-3">
        <div className="relative">
          <NavIcon name="search" className="pointer-events-none absolute left-3 top-1/2 h-6 w-6 -translate-y-1/2 text-ink/70" />
          <input
            ref={input}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setEnter(null);
              setShown(PAGE_SIZE);
              list.current?.scrollTo({ top: 0 });
            }}
            placeholder="Surah, verse, page or words"
            aria-label="Search the Quran"
            enterKeyHint="search"
            autoComplete="off"
            autoFocus
            className="h-12 w-full rounded-xl border-2 border-ink/15 bg-surface pl-12 pr-3 text-lg font-semibold text-ink outline-none placeholder:text-ink/70 focus:border-emerald"
          />
        </div>
        {asked === "" && (
          <div role="tablist" aria-label="Browse" className="mt-3 grid grid-cols-3 gap-1 rounded-2xl border-2 border-ink/10 p-1">
            {TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => {
                  setTab(t.id);
                  list.current?.scrollTo({ top: 0 });
                }}
                className={`h-11 rounded-xl text-lg font-extrabold transition-colors ${tab === t.id ? "bg-emerald text-white" : "text-ink/70 hover:bg-ink/5"}`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}
        {words && (
          <div role="group" aria-label="Search the translation in" className="mt-3 grid grid-cols-3 gap-2">
            {TRANSLATIONS.map((t) => (
              <button
                key={t.id}
                lang={t.id}
                aria-pressed={lang === t.id}
                onClick={() => {
                  setPicked(t.id);
                  setShown(PAGE_SIZE);
                  list.current?.scrollTo({ top: 0 });
                }}
                className={`h-11 rounded-xl border-2 px-2 text-base font-bold transition-colors ${lang === t.id ? "border-gold bg-gold/15 text-ink" : "border-ink/15 text-ink/70 hover:border-ink/30"}`}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div ref={list} className="min-h-0 flex-1 overflow-y-auto">
        {asked === "" ? (
          tab === "surah" ? (
            <ul className="lg:grid lg:grid-cols-2">
              {SURAHS.map((s) => (
                <SurahRow key={s.id} id={s.id} on={s.id === current} onOpen={onOpen} />
              ))}
            </ul>
          ) : tab === "juz" ? (
            <ul className="lg:grid lg:grid-cols-2">
              {JUZ.map(([surah, ayah], i) => (
                <li key={i}>
                  <PlaceRow title={`Juz ${i + 1}`} sub={`Starts at ${nameOf(surah)} ${surah}:${ayah}`} onClick={() => onOpen(surah, ayah)} />
                </li>
              ))}
            </ul>
          ) : (
            <Saved onOpen={onOpen} />
          )
        ) : (
          <>
            {(places.length > 0 || named.length > 0) && (
              <Group title="Go to">
                {places.map((g) => (
                  <li key={g.type}>
                    <PlaceRow {...describe(g)} onClick={() => onOpen(g.surah, g.type === "surah" ? undefined : g.ayah)} />
                  </li>
                ))}
                {named.map((n) => (
                  <li key={n.title}>
                    <PlaceRow title={n.title} sub={`${nameOf(n.surah)} ${n.surah}:${n.ayah}`} onClick={() => onOpen(n.surah, n.ayah)} />
                  </li>
                ))}
              </Group>
            )}
            {surahs.length > 0 && (
              <Group title="Surahs">
                {surahs.slice(0, SURAHS_SHOWN).map((s) => (
                  <SurahRow key={s.id} id={s.id} on={s.id === current} onOpen={onOpen} />
                ))}
              </Group>
            )}
            {words && !index && !failed && <Note>Loading the Quran text…</Note>}
            {words && !index && failed && (
              <div role="alert" className="p-6 text-center">
                <p className="text-base font-semibold text-ink">Could not load the Quran text. Check your connection.</p>
                <button onClick={retry} className="btn-outline mt-3">
                  Try again
                </button>
              </div>
            )}
            {verses && verses.total > 0 && (
              <Group title={`${verses.total} ${verses.total === 1 ? "verse" : "verses"}`} live>
                {verses.hits.map(({ row, arabic, translit, translation }) => (
                  <li key={`${row.surah}:${row.ayah}`}>
                    <button
                      data-hit
                      onClick={() => onOpen(row.surah, row.ayah)}
                      className="block w-full border-b border-ink/5 px-4 py-3 text-left transition-colors hover:bg-emerald/10 focus-visible:-outline-offset-4"
                    >
                      <span className="block text-base font-extrabold text-emerald-bright">
                        {nameOf(row.surah)} {row.surah}:{row.ayah}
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
                  Show more
                </button>
              </div>
            )}
            {nothing && (
              <Note>
                Nothing found for “{asked}” in the Arabic or in {translationOf(lang).label}. Try another language above.
              </Note>
            )}
          </>
        )}
      </div>
      {lang !== "en" && asked !== "" && verses && verses.total > 0 && (
        <p className="border-t-2 border-ink/10 px-4 py-2 text-sm font-semibold text-ink/70">Translation: {translationOf(lang).by}</p>
      )}
    </div>
  );
}

function describe(g: Goto): { title: string; sub: string } {
  const at = `${nameOf(g.surah)} ${g.surah}:${g.ayah}`;
  switch (g.type) {
    case "surah":
      return { title: `Surah ${g.surah}`, sub: nameOf(g.surah) };
    case "verse":
      return { title: `Verse ${g.surah}:${g.ayah}`, sub: nameOf(g.surah) };
    case "page":
      return { title: `Page ${g.page}`, sub: `Starts at ${at}` };
    case "juz":
      return { title: `Juz ${g.juz}`, sub: `Starts at ${at}` };
  }
}

function Group({ title, live, children }: { title: string; live?: boolean; children: React.ReactNode }) {
  return (
    <section>
      <h3 aria-live={live ? "polite" : undefined} className="bg-surface-2 px-4 py-2 text-sm font-extrabold uppercase tracking-wide text-ink/70">
        {title}
      </h3>
      <ul>{children}</ul>
    </section>
  );
}

function Note({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className="p-6 text-center text-base font-semibold text-ink/70">
      {children}
    </p>
  );
}

function PlaceRow({ title, sub, onClick }: { title: string; sub: string; onClick: () => void }) {
  return (
    <button data-hit onClick={onClick} className={ROW}>
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-bold text-ink">{title}</span>
        <span className="block text-sm font-semibold text-ink/70">{sub}</span>
      </span>
      <NavIcon name="chevron" className="h-6 w-6 shrink-0 text-ink/70" />
    </button>
  );
}

function SurahRow({ id, on, onOpen }: { id: number; on: boolean; onOpen: Open }) {
  const s = SURAHS[id - 1];
  return (
    <li>
      <button data-hit onClick={() => onOpen(s.id)} aria-current={on || undefined} className={`${ROW} ${on ? "bg-emerald/10" : ""}`}>
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-base font-extrabold ${on ? "bg-emerald text-white" : "bg-gold/15 text-gold-soft"}`}>
          {s.id}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-lg font-bold text-ink">{s.transliteration}</span>
          <span className="text-sm font-semibold text-ink/70">{s.ayahCount} verses</span>
        </span>
        <span className="ayah text-2xl text-emerald-bright" dir="rtl" lang="ar">
          {s.nameArabic}
        </span>
      </button>
    </li>
  );
}

function Saved({ onOpen }: { onOpen: Open }) {
  const bookmarks = useBookmarks();
  if (bookmarks.length === 0) return <Note>No saved verses yet. While reading, tap a verse and choose Save.</Note>;
  return (
    <ul>
      {bookmarks.map((b) => (
        <li key={`${b.surah}:${b.verse}`}>
          <PlaceRow title={`${nameOf(b.surah)} ${b.surah}:${b.verse}`} sub="Saved verse" onClick={() => onOpen(b.surah, b.verse)} />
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
      <mark key={start} className="rounded bg-gold/30 text-inherit">
        {text.slice(start, end)}
      </mark>,
    );
    done = end;
  }
  out.push(text.slice(done));
  return <>{out}</>;
}
