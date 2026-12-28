"use client";

import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Virtuoso, type VirtuosoHandle } from "react-virtuoso";
import type { Ayah, Surah } from "@/lib/quran/types";
import { loadSurah } from "@/lib/quran";
import { lastPageOf, loadPages, pageOf, surahsOnPages, isSegments, type Page } from "@/lib/quran/layout";
import { primaryRuleColor } from "@/lib/tajweed/rules";
import type { WordStatus } from "@/lib/align";
import { getReaderPosition, placeIn, rememberPlace, setReaderPosition } from "@/lib/reader-store";
import { jumpLanded, jumpPending, movedOn, useReading } from "@/lib/reading-store";
import { verseAt } from "@/lib/quran/verse-at";
import { useWide } from "@/lib/use-wide";
import { isMaskedSlot } from "@/lib/hifz";
import { AyahMarker, SurahBanner, Basmala } from "./MushafOrnaments";
import { WordSpan, type ViewStatus } from "./WordSpan";
import MushafPage from "./MushafPage";

export { isMaskedSlot } from "@/lib/hifz";

interface Props {
  ayat: Ayah[];
  /** Surah number, for the per-verse reciter audio. */
  surahNumber: number;
  statuses?: Record<number, ViewStatus>;
  /** Words with a tajweed remark after reciting. */
  remarks?: ReadonlySet<number>;
  showTajweed?: boolean;
  /** The next expected word while reciting live — gets a cursor + auto-follow. */
  activeIndex?: number;
  /** Memorisation: 0 = off, 1 = easy, 2 = medium, 3 = hide all. Masked words
   *  reveal on tap, or automatically when recited correctly. */
  maskLevel?: number;
  /** 1-based verse to start at (resume). */
  /** Set while the results of an attempt are shown: the verse it began at. */
  resultFrom?: number;
  initialTopVerse?: number;
  /** Reports the 1-based verse nearest the top as the reader scrolls. */
  onTopVerseChange?: (verse: number) => void;
  /** Controlled set of hidden words the reader has opened (memorisation).
   *  When omitted the view keeps its own. */
  revealed?: Set<number>;
  onReveal?: (refIndex: number) => void;
  /** Kept for callers; bookmarking now lives in the top bar. */
  bookmarks?: boolean;
  /** Translation / transliteration under each verse. With both off the text is
   *  shown as the printed mushaf pages. */
  showTranslation?: boolean;
  showTranslit?: boolean;
  /** Surah banner + basmala at the top (verse-block mode; the printed pages
   *  carry their own banners). */
  header?: boolean;
}

/** Verses per virtualised item in verse-block mode. */
const FLOW_CHUNK = 12;
const NO_COMPONENTS = {};

interface WordsProps {
  ayah: Ayah;
  surahNumber: number;
  baseRefIndex: number;
  statuses?: Record<number, ViewStatus>;
  /** Words with a tajweed remark after reciting. */
  remarks?: ReadonlySet<number>;
  showTajweed: boolean;
  tajweedEveryWord: boolean;
  activeIndex?: number;
  maskLevel: number;
  revealed?: Set<number>;
  onReveal?: (refIndex: number) => void;
}

/** The words of one verse plus its marker, inline (no block of its own). */
function VerseWords({
  ayah,
  surahNumber,
  baseRefIndex,
  statuses,
  remarks,
  showTajweed,
  tajweedEveryWord,
  activeIndex,
  maskLevel,
  revealed,
  onReveal,
}: WordsProps) {
  const hasFeedback = !!statuses;
  const len = ayah.words.length;

  // Render per-word spans only when a verse needs them (recited / has marks /
  // tajweed-coloured / memorisation masking); otherwise a single text node.
  let needWords =
    maskLevel > 0 || (activeIndex !== undefined && activeIndex >= baseRefIndex && activeIndex < baseRefIndex + len);
  if (!needWords) {
    for (let i = 0; i < len; i++) {
      const idx = baseRefIndex + i;
      if (statuses?.[idx] || remarks?.has(idx)) {
        needWords = true;
        break;
      }
      if (tajweedEveryWord && !hasFeedback && showTajweed && (ayah.words[i].rules?.length ?? 0) > 0) {
        needWords = true;
        break;
      }
    }
  }

  return (
    <>
      {needWords ? (
        ayah.words.map((word, i) => {
          const idx = baseRefIndex + i;
          const status = statuses?.[idx];
          // Memorisation: hide the word unless tapped open or recited correctly.
          const said = status === "correct" || status === "close";
          const masked = maskLevel > 0 && isMaskedSlot(idx, maskLevel) && !revealed?.has(idx) && !said;
          return (
            <WordSpan
              key={i}
              text={word.uthmani}
              translit={word.translit}
              masked={masked}
              onReveal={() => onReveal?.(idx)}
              colorClass={!hasFeedback && showTajweed ? primaryRuleColor(word.rules ?? []) : null}
              status={status}
              active={activeIndex === idx}
              remark={remarks?.has(idx)}
              sv={`${surahNumber}:${ayah.number}`}
            />
          );
        })
      ) : (
        <span data-sv={`${surahNumber}:${ayah.number}`}>{ayah.words.map((w) => w.uthmani).join(" ")} </span>
      )}
      <AyahMarker surah={surahNumber} verse={ayah.number} />{" "}
    </>
  );
}

interface FlowProps {
  ayat: Ayah[];
  offsets: number[];
  from: number;
  to: number; // exclusive
  surahNumber: number;
  statuses?: Record<number, ViewStatus>;
  /** Words with a tajweed remark after reciting. */
  remarks?: ReadonlySet<number>;
  showTajweed: boolean;
  tajweedEveryWord: boolean;
  activeIndex?: number;
  maskLevel: number;
  revealed?: Set<number>;
  onReveal?: (refIndex: number) => void;
  showTranslation: boolean;
  showTranslit: boolean;
}

/**
 * A run of verses. Without translation they share one justified paragraph
 * (the fallback when the printed layout is unavailable); with translation on,
 * each verse gets its own block with the translation beneath.
 */
const FlowBlock = memo(function FlowBlock(p: FlowProps) {
  const flowing = !p.showTranslation && !p.showTranslit;
  const verses = [];
  for (let i = p.from; i < p.to; i++) verses.push(i);
  const words = (i: number) => (
    <VerseWords
      ayah={p.ayat[i]}
      surahNumber={p.surahNumber}
      baseRefIndex={p.offsets[i]}
      statuses={p.statuses}
      remarks={p.remarks}
      showTajweed={p.showTajweed}
      tajweedEveryWord={p.tajweedEveryWord}
      activeIndex={p.activeIndex}
      maskLevel={p.maskLevel}
      revealed={p.revealed}
      onReveal={p.onReveal}
    />
  );
  if (flowing) {
    return (
      <p className="ayah">
        {verses.map((i) => (
          <span key={p.ayat[i].number} data-verse={p.ayat[i].number}>
            {words(i)}
          </span>
        ))}
      </p>
    );
  }
  return (
    <div>
      {verses.map((i) => {
        const a = p.ayat[i];
        const translit = p.showTranslit && p.maskLevel === 0 ? a.translit : undefined;
        const translation = p.showTranslation && p.maskLevel < 2 ? a.translation : undefined;
        return (
          <div key={a.number} data-verse={a.number} className="verse-row border-b border-paper-ink/8 py-2 last:border-0">
            <p className="ayah">{words(i)}</p>
            <div>
            {translit && (
              <p className="mt-1 text-sm italic text-paper-ink/70" dir="ltr">
                {translit}
              </p>
            )}
            {translation && (
              <p className="mt-1 text-[15px] leading-relaxed text-paper-ink/80" dir="ltr" lang={a.lang ?? "en"}>
                <span className="mr-1 text-xs font-semibold text-paper-ink/70">{a.number}</span>
                {translation}
              </p>
            )}
            {translation && a.notes && (
              <details className="mt-1 text-sm text-paper-ink/70" dir="ltr">
                <summary className="cursor-pointer font-semibold">Notes</summary>
                <p className="whitespace-pre-line leading-relaxed" lang={a.lang}>
                  {a.notes}
                </p>
              </details>
            )}
            </div>
          </div>
        );
      })}
    </div>
  );
}, flowEqual);

function flowEqual(prev: FlowProps, next: FlowProps): boolean {
  if (prev.ayat !== next.ayat || prev.from !== next.from || prev.to !== next.to) return false;
  if (prev.showTajweed !== next.showTajweed || prev.tajweedEveryWord !== next.tajweedEveryWord) return false;
  if (prev.maskLevel !== next.maskLevel) return false;
  if (prev.showTranslation !== next.showTranslation || prev.showTranslit !== next.showTranslit) return false;
  const base = next.offsets[next.from];
  const end = next.to < next.offsets.length ? next.offsets[next.to] : Number.MAX_SAFE_INTEGER;
  const prevActiveHere = prev.activeIndex !== undefined && prev.activeIndex >= base && prev.activeIndex < end;
  const nextActiveHere = next.activeIndex !== undefined && next.activeIndex >= base && next.activeIndex < end;
  if ((prevActiveHere || nextActiveHere) && prev.activeIndex !== next.activeIndex) return false;
  const last = next.to < next.offsets.length ? next.offsets[next.to] : base + countWords(next.ayat, next.from, next.to);
  for (let idx = base; idx < last; idx++) {
    if (prev.statuses?.[idx] !== next.statuses?.[idx]) return false;
    if (prev.remarks?.has(idx) !== next.remarks?.has(idx)) return false;
    if (next.maskLevel > 0 && (prev.revealed?.has(idx) ?? false) !== (next.revealed?.has(idx) ?? false)) return false;
  }
  return true;
}

function countWords(ayat: Ayah[], from: number, to: number): number {
  let n = 0;
  for (let i = from; i < to; i++) n += ayat[i].words.length;
  return n;
}

/** The printed pages that carry the verses being shown. On a wide screen the
 *  book lies open: whole spreads, the odd page on the right. */
interface Book {
  ayat: Ayah[];
  /** Pages side by side. */
  across: 1 | 2;
  first: number;
  pages: Page[];
  texts: Map<number, Surah>;
}

/** How far down the screen a verse gone to is placed, clear of the header. */
const LANDING = 110;
/** On a phone lying down the header scrolls away, and there is little room. */
const LANDING_LOW = 24;
const HANDS = ["wheel", "touchstart", "pointerdown", "keydown"] as const;

/** Placeholder with the shape of a page while its layout loads. */
function PageSkeleton() {
  return (
    <div className="mushaf px-3 py-4 sm:px-8 sm:py-7" aria-busy="true">
      <div className="mpage">
        {Array.from({ length: 15 }, (_, i) => (
          <div key={i} className="mline">
            <span className="mskel" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** The results of an attempt fill the upper part of the screen. */
function atResults(): boolean {
  const box = document.querySelector("[data-results]")?.getBoundingClientRect();
  return !!box && box.bottom > window.innerHeight * 0.45;
}

export default function SurahView({
  ayat,
  surahNumber,
  statuses,
  remarks,
  showTajweed = true,
  activeIndex,
  maskLevel = 0,
  initialTopVerse,
  onTopVerseChange,
  revealed: revealedProp,
  onReveal: onRevealProp,
  showTranslation = false,
  showTranslit = false,
  header = true,
  resultFrom,
}: Props) {
  const wordOffsets = useMemo(() => {
    const o: number[] = [];
    let acc = 0;
    for (const a of ayat) {
      o.push(acc);
      acc += a.words.length;
    }
    return o;
  }, [ayat]);
  const ayahIndex = useMemo(() => {
    const m = new Map<number, number>();
    ayat.forEach((a, i) => m.set(a.number, i));
    return m;
  }, [ayat]);
  // Global word index of a word of this surah, or undefined outside the shown verses.
  const refIndex = useCallback(
    (ayah: number, word: number): number | undefined => {
      const i = ayahIndex.get(ayah);
      if (i === undefined || word < 0 || word >= ayat[i].words.length) return undefined;
      return wordOffsets[i] + word;
    },
    [ayahIndex, wordOffsets, ayat],
  );

  // Words the reader has tapped open (in addition to ones revealed by reciting).
  // Controlled by the parent when it needs to peek programmatically.
  const [ownRevealed, setOwnRevealed] = useState<Set<number>>(() => new Set());
  useEffect(() => {
    setOwnRevealed(new Set());
  }, [ayat, maskLevel]);
  const ownReveal = useCallback((refIndex: number) => {
    setOwnRevealed((prev) => {
      const next = new Set(prev);
      next.add(refIndex);
      return next;
    });
  }, []);
  const revealed = revealedProp ?? ownRevealed;
  const reveal = onRevealProp ?? ownReveal;

  // Page mode: the printed mushaf pages, unless translation/transliteration
  // is on (then one block per verse). Falls back to flowing text if the
  // layout cannot be loaded.
  const flowing = !showTranslation && !showTranslit;
  const across = useWide() ? 2 : 1;
  const [book, setBook] = useState<Book | null>(null);
  const [bookFailed, setBookFailed] = useState(false);
  useEffect(() => {
    if (!flowing || ayat.length === 0) return;
    let cancelled = false;
    let first = pageOf(surahNumber, ayat[0].number);
    let last = lastPageOf(surahNumber, ayat[ayat.length - 1].number);
    if (across === 2) {
      first -= (first + 1) % 2;
      last += last % 2;
    }
    (async () => {
      const pages = await loadPages(first, last);
      const ids = surahsOnPages(pages);
      const loaded = await Promise.all(ids.map((id) => loadSurah(id)));
      if (cancelled) return;
      setBook({ ayat, across, first, pages, texts: new Map(ids.map((id, i) => [id, loaded[i]])) });
      setBookFailed(false);
    })().catch(() => {
      if (!cancelled) setBookFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, [flowing, surahNumber, ayat, across]);
  const pageMode = flowing && !bookFailed;
  const ready = book !== null && book.ayat === ayat && book.across === across;

  const virtuosoRef = useRef<VirtuosoHandle>(null);
  const lastActiveVerse = useRef(-1);
  const virtualized = pageMode ? (book?.pages.length ?? 0) > 3 : ayat.length > 20;
  const showHeader = !pageMode && header && ayat.length > 0 && ayat[0].number === 1;
  // Al-Fatiha's first verse *is* the basmala; At-Tawbah has none.
  const basmala = showHeader && surahNumber !== 1 && surahNumber !== 9;

  // Virtualised items: printed pages, or runs of verses (verse-block mode).
  const chunks = useMemo(() => {
    const out: { from: number; to: number }[] = [];
    const size = ayat.length > 20 ? FLOW_CHUNK : Math.max(1, ayat.length);
    for (let i = 0; i < ayat.length; i += size) out.push({ from: i, to: Math.min(ayat.length, i + size) });
    return out;
  }, [ayat]);
  const perItem = book?.across ?? 1;
  const itemCount = pageMode ? Math.ceil((book?.pages.length ?? 0) / perItem) : chunks.length;
  const itemOfVerse = (verseIdx: number) =>
    pageMode && book
      ? Math.floor((pageOf(surahNumber, ayat[verseIdx]?.number ?? 1) - book.first) / perItem)
      : Math.floor(verseIdx / (ayat.length > 20 ? FLOW_CHUNK : Math.max(1, ayat.length)));
  const firstVerseOfItem = (i: number): number => {
    if (pageMode && book) {
      for (const page of book.pages.slice(i * perItem, (i + 1) * perItem))
        for (const line of page) {
          if (!isSegments(line)) continue;
          for (const [s, a] of line) if (s === surahNumber && ayahIndex.has(a)) return a;
        }
      return ayat[0]?.number ?? 1;
    }
    return ayat[chunks[i]?.from ?? 0]?.number ?? 1;
  };

  // Where the reader is, for the top bar, the saved place and where reciting
  // starts: the verse being recited, or as the page scrolls the first one that
  // begins in the upper part of the screen (else the one that fills it).
  const holdPlace = useRef(0);
  // While the results of an attempt are shown: whether the reader has touched
  // the page, whether they have left the results, and the place saved until then.
  const handled = useRef(false);
  const left = useRef(false);
  const kept = useRef<number | undefined>(undefined);
  const stand = useCallback(
    (verse: number) => {
      const page = pageOf(surahNumber, verse);
      setReaderPosition(surahNumber, verse, page);
      rememberPlace(surahNumber, verse, page);
      movedOn(surahNumber, verse);
    },
    [surahNumber],
  );
  const activeRef = useRef(activeIndex);
  activeRef.current = activeIndex;
  useEffect(() => {
    const here = getReaderPosition();
    if (ayat.length > 0 && (here.surah !== surahNumber || !ayahIndex.has(here.verse)))
      setReaderPosition(surahNumber, ayat[0].number, pageOf(surahNumber, ayat[0].number));
    if (typeof window === "undefined") return;
    let raf = 0;
    const update = () => {
      const here = getReaderPosition();
      const rows = Array.from(document.querySelectorAll<HTMLElement>("[data-verse]"), (el) => {
        const r = el.getBoundingClientRect();
        const begins = (el.dataset.begins ?? el.dataset.verse!).split(" ").filter(Boolean).map(Number);
        return { page: el.closest<HTMLElement>(".mpage")?.dataset.page, verse: Number(el.dataset.verse), begins, top: r.top, bottom: r.bottom };
      });
      const at = here.surah === surahNumber ? { verse: here.verse, page: String(pageOf(surahNumber, here.verse)) } : undefined;
      return verseAt(rows, { top: 64, height: window.innerHeight }, at);
    };
    let settle: ReturnType<typeof setTimeout> | undefined;
    const look = () => {
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = 0; // first of all: every way out of here must let the next look in
          if (activeRef.current !== undefined || performance.now() < holdPlace.current) return; // the verse being read, or gone to, wins
          if (atResults()) {
            // Back up at the results: they speak of the verse the attempt began
            // at, and the way there was not reading.
            if (!left.current || resultFrom === undefined) return;
            left.current = false;
            setReaderPosition(surahNumber, resultFrom, pageOf(surahNumber, resultFrom));
            if (kept.current) rememberPlace(surahNumber, kept.current, pageOf(surahNumber, kept.current));
            return;
          }
          const verse = update();
          if (!verse) return;
          // Nor is the way down from them past earlier verses, until the reader
          // is where they were or has gone to a verse.
          if (resultFrom !== undefined && !left.current) {
            if (!handled.current || verse < resultFrom) return;
            left.current = true;
          }
          fresh.current = false;
          stand(verse);
        });
    };
    const onScroll = () => {
      look();
      // Once more when it is still: the list measures the pages it drew, which
      // moves the lines without a scroll to tell of it.
      clearTimeout(settle);
      settle = setTimeout(look, 150);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(settle);
      window.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [surahNumber, ayat, ayahIndex, stand, resultFrom]);

  // Follow the reciter, book-style: keep the verse being recited in view.
  useEffect(() => {
    if (activeIndex === undefined) {
      lastActiveVerse.current = -1;
      return;
    }
    let v = 0;
    for (let i = 0; i < wordOffsets.length; i++) {
      if (wordOffsets[i] <= activeIndex) v = i;
      else break;
    }
    if (v === lastActiveVerse.current) return;
    lastActiveVerse.current = v;
    const verse = ayat[v]?.number ?? 1;
    stand(verse);

    if (typeof document === "undefined") return;
    const el = document.querySelector<HTMLElement>(`[data-verse="${verse}"]`);
    if (el) {
      const rect = el.getBoundingClientRect();
      const mid = window.scrollY + rect.top + rect.height / 2;
      window.scrollTo({ top: mid - window.innerHeight * 0.42, behavior: "smooth" });
    } else if (virtualized) {
      virtuosoRef.current?.scrollToIndex({ index: itemOfVerse(v), align: "center", behavior: "smooth" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex, wordOffsets, virtualized, ready]);

  // Going to a verse. One goal at a time, whatever set it: a verse asked for (a
  // search, a bookmark, a mistake), the place where the reader last was, or the
  // same place again when the page is laid out anew (a turned tablet, the
  // translation switched on). The goal stands until the verse has lain still.
  const { jump, verse: asked, surah: askedIn } = useReading();
  const layout = `${pageMode ? across : 0}:${ayat.length}`;
  const was = useRef({ surah: 0, layout: "" });
  const goal = useRef<{ verse: number; mark: boolean } | null>(null);
  /** Opened at the top for want of a better place; a saved one may still arrive. */
  const fresh = useRef(false);
  const [trip, setTrip] = useState(0);
  const [found, setFound] = useState<{ verse: number } | null>(null);
  const [away, setAway] = useState(false);
  const settled = !pageMode || ready;
  const go = useCallback((verse: number, mark: boolean) => {
    goal.current = { verse, mark };
    fresh.current = false;
    left.current = true;
    holdPlace.current = Infinity;
    setTrip((n) => n + 1);
  }, []);
  useLayoutEffect(() => {
    if (ayat.length === 0) return;
    const first = ayat[0].number;
    const inView = (v?: number): v is number => v !== undefined && ayahIndex.has(v);
    const mounted = was.current.surah === 0;
    const opened = was.current.surah !== surahNumber;
    const relaid = !opened && was.current.layout !== layout;
    was.current = { surah: surahNumber, layout };
    const wanted = askedIn === surahNumber && inView(asked) ? asked : undefined;
    if (wanted !== undefined && jumpPending()) return go(wanted, wanted > 1);
    if (opened) {
      const place = placeIn(surahNumber);
      const to = wanted ?? (inView(place) ? place : first);
      const lost = to === first && wanted === undefined && place === undefined;
      if (mounted && to !== first) setAway(true);
      go(to, false);
      fresh.current = lost;
      return;
    }
    if (relaid && !goal.current) {
      const here = getReaderPosition();
      go(here.surah === surahNumber && inView(here.verse) ? here.verse : first, false);
    }
  }, [jump, asked, askedIn, surahNumber, ayat, ayahIndex, layout, go]);
  // The place saved with the account, when this device knows no better.
  useEffect(() => {
    if (fresh.current && initialTopVerse && initialTopVerse > 1 && ayahIndex.has(initialTopVerse)) go(initialTopVerse, false);
  }, [initialTopVerse, ayahIndex, go]);
  // An attempt is judged: the reader is back where it began, ready to try it
  // again, and the page goes there when the results are put away.
  const hadResult = useRef(false);
  useLayoutEffect(() => {
    if (resultFrom !== undefined) {
      hadResult.current = true;
      handled.current = false;
      left.current = false;
      kept.current = placeIn(surahNumber);
      if (ayahIndex.has(resultFrom)) setReaderPosition(surahNumber, resultFrom, pageOf(surahNumber, resultFrom));
      const on = () => void (handled.current = true);
      for (const e of HANDS) window.addEventListener(e, on, { passive: true });
      return () => {
        for (const e of HANDS) window.removeEventListener(e, on);
      };
    }
    if (!hadResult.current) return;
    hadResult.current = false;
    const here = getReaderPosition();
    if (!goal.current && here.surah === surahNumber && ayahIndex.has(here.verse)) go(here.verse, false);
  }, [resultFrom, surahNumber, ayahIndex, go]);
  // Turned or resized: the lines break elsewhere, the verse stays.
  useEffect(() => {
    let width = window.innerWidth;
    const onResize = () => {
      if (window.innerWidth === width) return;
      width = window.innerWidth;
      const here = getReaderPosition();
      if (atResults()) return;
      const atTop = window.scrollY < 8 && here.verse === ayat[0]?.number;
      if (!goal.current && !atTop && here.surah === surahNumber && ayahIndex.has(here.verse)) go(here.verse, false);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [surahNumber, ayat, ayahIndex, go]);

  useEffect(() => {
    const to = goal.current;
    if (!to || !settled) return;
    const i = ayahIndex.get(to.verse);
    if (i === undefined) return;
    const started = performance.now();
    const down = window.innerHeight <= 480 ? LANDING_LOW : LANDING;
    const atStart = i === 0; // of the surah, or of the passage being practised
    let calm = 0;
    let lastY = -1;
    let there = false;
    let timer: ReturnType<typeof setTimeout>;
    const stop = () => {
      clearTimeout(timer);
      if (goal.current === to) goal.current = null;
      holdPlace.current = performance.now() + 150;
      setAway(false);
      for (const e of HANDS) window.removeEventListener(e, hands);
    };
    // The reader takes over: never pull the page out of their hands.
    const hands = () => void (there && stop());
    const step = () => {
      const el = document.querySelector<HTMLElement>(`.mushaf [data-sv="${surahNumber}:${to.verse}"]`);
      const box = (el?.firstElementChild ?? el)?.getBoundingClientRect();
      const y = window.scrollY;
      if (atStart) window.scrollTo({ top: 0 });
      if (box) {
        const off = atStart ? y : box.top - down;
        // Near the end of the surah there may be no further to go: then it is
        // enough that the verse can be seen.
        const atEnd = y >= document.documentElement.scrollHeight - window.innerHeight - 2;
        const lies = Math.abs(off) <= 2 || (atEnd && off > 0 && box.top < window.innerHeight * 0.75);
        if (!lies && !atStart) {
          const item = virtualized ? el?.closest("[data-item-index]") : null;
          // The list keeps correcting its own scrolling while it measures, so it
          // is asked for the exact height; moving the page beside it would only
          // have the two pulling against each other.
          if (item) virtuosoRef.current?.scrollToIndex({ index: itemOfVerse(i), align: "start", offset: box.top - item.getBoundingClientRect().top - down });
          else window.scrollTo({ top: Math.max(0, y + off) });
        }
        calm = y === lastY && lies ? calm + 1 : 0;
        lastY = y;
        if (!there) {
          there = true;
          setReaderPosition(surahNumber, to.verse, pageOf(surahNumber, to.verse));
          if (to.mark) {
            rememberPlace(surahNumber, to.verse, pageOf(surahNumber, to.verse));
            setFound({ verse: to.verse });
          }
          jumpLanded();
          setAway(false);
        }
      } else if (virtualized && !atStart) {
        calm = 0;
        virtuosoRef.current?.scrollToIndex({ index: itemOfVerse(i), align: "start" });
      }
      // The pages above are measured as they are drawn and may push the verse
      // about, so it is watched until it has lain still for a while.
      if (calm >= 10 || performance.now() - started > 5000) stop();
      else timer = setTimeout(step, 80);
    };
    step();
    // Not at once: the key press that asked for the verse is still on its way.
    const listen = setTimeout(() => {
      for (const e of HANDS) window.addEventListener(e, hands, { passive: true });
    }, 0);
    return () => {
      clearTimeout(timer);
      clearTimeout(listen);
      for (const e of HANDS) window.removeEventListener(e, hands);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trip, settled, ayahIndex, virtualized]);
  useEffect(() => {
    if (found === null) return;
    const t = setTimeout(() => setFound(null), 4000);
    return () => clearTimeout(t);
  }, [found]);
  const foundCss = found !== null && (
    <style>{`.mushaf [data-sv="${surahNumber}:${found.verse}"]:not(.contents), .mushaf [data-sv="${surahNumber}:${found.verse}"] .word { background: rgb(var(--c-gold-soft) / 0.22); border-radius: 0.2em; }`}</style>
  );
  // Not shown until it is at the right place, when it opens somewhere else.
  const shell = `mushaf px-3 py-4 sm:px-8 sm:py-7 ${away ? "invisible" : ""}`;

  const renderPage = (i: number) =>
    book?.pages[i] && (
      <MushafPage
        key={i}
        page={book.first + i}
        lines={book.pages[i]}
        texts={book.texts}
        surahNumber={surahNumber}
        refIndex={refIndex}
        statuses={statuses}
        remarks={remarks}
        showTajweed={showTajweed}
        activeIndex={activeIndex}
        maskLevel={maskLevel}
        revealed={revealed}
        onReveal={reveal}
      />
    );
  const renderItem = (i: number) =>
    pageMode && book ? (
      perItem === 2 ? (
        <div className="spread">
          {renderPage(i * 2)}
          {renderPage(i * 2 + 1)}
        </div>
      ) : (
        renderPage(i)
      )
    ) : (
      <FlowBlock
        ayat={ayat}
        offsets={wordOffsets}
        from={chunks[i].from}
        to={chunks[i].to}
        surahNumber={surahNumber}
        statuses={statuses}
        remarks={remarks}
        showTajweed={showTajweed}
        tajweedEveryWord={ayat.length <= 20}
        activeIndex={activeIndex}
        maskLevel={maskLevel}
        revealed={revealed}
        onReveal={reveal}
        showTranslation={showTranslation}
        showTranslit={showTranslit}
      />
    );

  // Stable component identity so Virtuoso doesn't remount the banner each render.
  const Header = useMemo(() => {
    const H = () => (
      <>
        {showHeader && <SurahBanner surahNumber={surahNumber} />}
        {basmala && <Basmala />}
      </>
    );
    return H;
  }, [showHeader, basmala, surahNumber]);

  if (pageMode && !ready) return <PageSkeleton />;

  // A few pages or a short surah: render plainly — no need to virtualise.
  if (!virtualized) {
    return (
      <div className={shell}>
        {foundCss}
        <Header />
        {Array.from({ length: itemCount }, (_, i) => (
          <div key={i}>{renderItem(i)}</div>
        ))}
      </div>
    );
  }

  return (
    <div className={shell}>
      {foundCss}
      <Virtuoso
        key={`${pageMode}${perItem}`}
        ref={virtuosoRef}
        useWindowScroll
        totalCount={itemCount}
        overscan={600}
        increaseViewportBy={300}
        components={pageMode ? NO_COMPONENTS : { Header }}
        rangeChanged={(r) => {
          const verse = firstVerseOfItem(r.startIndex);
          onTopVerseChange?.(verse);
        }}
        itemContent={(i) => renderItem(i)}
      />
    </div>
  );
}
