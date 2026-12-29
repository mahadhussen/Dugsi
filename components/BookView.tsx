"use client";

import { Fragment, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { loadSurah } from "@/lib/quran";
import type { Ayah, Surah } from "@/lib/quran/types";
import { arriveAt, openAt, turned, versesOn, wordsOn, type Across } from "@/lib/quran/book";
import { PAGE_COUNT, loadPages, pageOf, surahsOnPages, type Page } from "@/lib/quran/layout";
import { translationOf, withTranslation, type Lang } from "@/lib/quran/translations";
import { SURAHS } from "@/lib/quran";
import { placeIn, rememberPlace, setReaderPosition } from "@/lib/reader-store";
import { getReading, jumpLanded, jumpPending, movedOn, setReading, useReading } from "@/lib/reading-store";
import { stills, turning, type Still, type Turning } from "@/lib/page-turn";
import { useSettings } from "@/lib/settings";
import { useT } from "@/lib/i18n";
import { useTwoPages } from "@/lib/use-wide";
import { Icon } from "./Icon";
import ColourNotes from "./ColourNotes";
import MushafPage from "./MushafPage";
import type { ViewStatus } from "./WordSpan";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
/** A page looked at this long is where the reader is, though nothing was done. */
const DWELL_MS = 10_000;

interface Props {
  /** The verses in use: the surah, or the passage of it being practised. */
  ayat: Ayah[];
  surahNumber: number;
  /** The verse the Sheikh is reading: it lies on a pale green band. */
  lit?: number;
  statuses?: Record<number, ViewStatus>;
  /** Words with a tajweed remark after reciting. */
  remarks?: ReadonlySet<number>;
  /** The word being read, or expected next. The book turns by itself with it. */
  activeIndex?: number;
  /** Memorisation: 0 = off, 1 = easy, 2 = medium, 3 = hide all. */
  maskLevel?: number;
  revealed?: Set<number>;
  onReveal?: (refIndex: number) => void;
  /** Reciting: words that are not part of it are paler. */
  strict?: boolean;
  /** Somebody is reading, the Sheikh or the reader: turning only looks ahead. */
  live?: boolean;
  /** Set while the results of an attempt are shown: the verse it began at. */
  resultFrom?: number;
  /** The place saved with the account, when this device knows no better. */
  initialTopVerse?: number;
  /** The reader turned to this verse. */
  onTurn?: (verse: number) => void;
  /** These pages lie open now. */
  onOpen?: (first: number, last: number) => void;
  /** Shown beside the page on a wide screen and above it on a phone. */
  beside?: React.ReactNode;
  /** What stands in the bar between the two arrows. */
  children?: React.ReactNode;
}

/** The pages lying open, with the text of every surah on them. */
interface Open {
  first: number;
  across: Across;
  lang: Lang;
  pages: Page[];
  texts: Map<number, Surah>;
}

const texts = new Map<number, Promise<Surah>>();
function textOf(id: number): Promise<Surah> {
  let p = texts.get(id);
  if (!p) {
    p = loadSurah(id);
    p.catch(() => texts.delete(id)); // a lost connection is tried again
    texts.set(id, p);
  }
  return p;
}
async function openPages(first: number, across: Across, lang: Lang): Promise<Open> {
  const pages = await loadPages(first, Math.min(PAGE_COUNT, first + across - 1));
  const ids = surahsOnPages(pages);
  const [basmala, ...loaded] = await Promise.all([textOf(1), ...ids.map((id) => textOf(id).then((s) => withTranslation(s, lang)))]);
  return { first, across, lang, pages, texts: new Map([[1, basmala], ...ids.map((id, i): [number, Surah] => [id, loaded[i]])]) };
}

function useOpenPages(first: number, across: Across, lang: Lang, before: () => void) {
  const leaving = useRef(before);
  leaving.current = before;
  const [open, setOpen] = useState<Open | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    openPages(first, across, lang)
      .then((o) => {
        if (cancelled) return;
        leaving.current();
        setOpen(o);
        // The pages on either side, so that turning is instant.
        for (const way of [1, -1] as const) {
          const next = turned(first, across, way);
          if (next !== null) openPages(next, across, lang).catch(() => {});
        }
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [first, across, lang, attempt]);
  return { open, failed, retry: () => setAttempt((n) => n + 1) };
}

/** A finger on the leaf: where it took hold, which way, how far, and the page it was let go to. */
interface Grip {
  x: number;
  way: 1 | -1;
  by: number;
  to: number;
  done: boolean;
}

/** Only to look at (React 18 passes the attribute on, but does not know it). */
const INERT = { inert: "" as unknown as boolean, "aria-hidden": true } as const;

/** What the bars leave of the screen for the page. */
const view = () => ({
  top: Math.max(document.querySelector(".page-header")?.getBoundingClientRect().bottom ?? 0, 0),
  bottom: document.querySelector(".book-bar")?.getBoundingClientRect().top ?? window.innerHeight,
});

/** A line with little on it is written larger, up to this much, so that its
 *  words stand together as in print instead of far apart. */
const FILL = 1.25;

/** The widest line decides the size of the letters, so that every line has its
 *  words, as in print; and the page fits the screen when that costs little. */
function fit(box: HTMLElement) {
  const all = [...box.querySelectorAll<HTMLElement>(".mtext")];
  // Measuring makes the page tiny for a moment, and what is tiny cannot be scrolled.
  const [inBox, inWindow] = [box.scrollTop, window.scrollY];
  for (const t of all) {
    t.classList.add("measuring");
    t.style.fontSize = "1px";
  }
  const room = all.map((t) => ({ w: t.clientWidth, h: t.clientHeight }));
  for (const t of all) t.style.fontSize = "40px";
  const lines: { el: HTMLElement; w: number; page: number }[] = [];
  const sizes = all.map((t, i) => {
    let widest = 1;
    let height = 40 * 0.25; // .mtext keeps that much free under the last line
    for (const line of t.children as unknown as HTMLElement[]) {
      height += line.offsetHeight;
      if (!line.classList.contains("mline-t")) continue;
      const parts = line.querySelectorAll<HTMLElement>(".word, .ayah-marker");
      let w = (parts.length - 1) * 40 * 0.16;
      for (const p of parts) w += p.getBoundingClientRect().width;
      widest = Math.max(widest, w);
      lines.push({ el: line, w, page: i });
    }
    const byWidth = ((40 * room[i].w) / widest) * 0.985;
    const byHeight = ((40 * room[i].h) / height) * 0.985;
    return byHeight >= byWidth * 0.8 ? Math.min(byWidth, byHeight) : byWidth;
  });
  const px = Math.min(...sizes);
  const size = `${px.toFixed(2)}px`;
  all.forEach((_, page) => {
    const own = lines.filter((l) => l.page === page);
    const fill = (l: (typeof own)[number]) => Math.max(1, Math.min(FILL, (room[page].w * 0.985 * 40) / (l.w * px)));
    const spread = own.filter((l) => !l.el.classList.contains("mline-c")).map(fill).sort((a, b) => a - b);
    // A centred line has no width to fill: it is as large as the page mostly is.
    const usual = spread.length ? spread[spread.length >> 1] : 1;
    for (const l of own) l.el.style.setProperty("--fill", (l.el.classList.contains("mline-c") ? Math.min(usual, fill(l)) : fill(l)).toFixed(3));
  });
  for (const t of all) {
    t.classList.remove("measuring");
    t.style.fontSize = size;
  }
  if (box.scrollTop !== inBox) box.scrollTop = inBox;
  if (window.scrollY !== inWindow) window.scrollTo({ top: inWindow });
}

/**
 * The Quran as a book: the printed page (two where there is room), what its
 * verses mean beside or under it, and a bar to turn the page. Where the reader
 * is, is always one verse; the pages that lie open follow from it.
 */
export default function BookView({
  ayat,
  surahNumber,
  lit,
  statuses,
  remarks,
  activeIndex,
  maskLevel = 0,
  revealed,
  onReveal,
  strict = false,
  live = false,
  resultFrom,
  initialTopVerse,
  onTurn,
  onOpen,
  beside,
  children,
}: Props) {
  const t = useT();
  const settings = useSettings();
  const meaning = (settings.showTranslation && maskLevel < 2) || (settings.showTranslit && maskLevel === 0);
  const solo = !meaning && !beside;
  // A colour is only shown where it is explained. Reciting, green means right;
  // memorising, neither colour nor note may give a hidden word away.
  const coloured = settings.showTajweed && !statuses && !strict && maskLevel === 0;
  const across: Across = useTwoPages(solo) ? 2 : 1;
  const lang = settings.showTranslation ? settings.translationLang : "en";

  const offsets = useMemo(() => {
    const m = new Map<number, { from: number; length: number }>();
    let n = 0;
    for (const a of ayat) {
      m.set(a.number, { from: n, length: a.words.length });
      n += a.words.length;
    }
    return m;
  }, [ayat]);
  // Global word index of a word of this surah, or undefined outside the shown verses.
  const refIndex = useCallback(
    (ayah: number, word: number): number | undefined => {
      const o = offsets.get(ayah);
      return o && word >= 0 && word < o.length ? o.from + word : undefined;
    },
    [offsets],
  );

  // Where the reader is. A new surah opens at the verse asked for, else where
  // the reader last was in it, else at its beginning.
  const { jump, verse: asked, surah: askedIn } = useReading();
  const wanted = askedIn === surahNumber && asked !== undefined && offsets.has(asked) ? asked : undefined;
  const landing = () => {
    const place = placeIn(surahNumber);
    return wanted ?? (place !== undefined && offsets.has(place) ? place : ayat[0].number);
  };
  const [at, setAt] = useState(() => ({ surah: surahNumber, verse: landing() }));
  /** A page looked ahead to while somebody is reading. */
  const [peek, setPeek] = useState<number | null>(null);
  const peeked = useRef(peek);
  peeked.current = peek;
  /** The page being turned to, until it lies open: quick turns add up. */
  const aim = useRef<number | null>(null);
  if (at.surah !== surahNumber || !offsets.has(at.verse)) {
    setAt({ surah: surahNumber, verse: landing() });
    setPeek(null);
  }

  const [found, setFound] = useState<number | null>(null);
  const fresh = useRef(false);
  const stand = useCallback(
    (verse: number, remember: boolean, named = true) => {
      const page = pageOf(surahNumber, verse);
      fresh.current = false;
      setAt((was) => (was.surah === surahNumber && was.verse === verse ? was : { surah: surahNumber, verse }));
      if (named) setReaderPosition(surahNumber, verse, page);
      if (remember) rememberPlace(surahNumber, verse, page);
      movedOn(surahNumber, verse);
    },
    [surahNumber],
  );
  const opened = useRef(0);
  useIsoLayoutEffect(() => {
    const first = opened.current !== surahNumber;
    opened.current = surahNumber;
    if (wanted !== undefined && jumpPending()) {
      // Marked, except at the beginning, where there is nothing to look for.
      stand(wanted, wanted > 1);
      setPeek(null);
      aim.current = null;
      setFound(wanted > 1 ? wanted : null);
      jumpLanded();
    } else if (first) {
      const lost = wanted === undefined && placeIn(surahNumber) === undefined;
      stand(landing(), false);
      fresh.current = lost;
      jumpLanded();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jump, wanted, surahNumber, stand]);
  useEffect(() => {
    if (fresh.current && initialTopVerse && initialTopVerse > 1 && offsets.has(initialTopVerse)) stand(initialTopVerse, false);
  }, [initialTopVerse, offsets, stand]);
  // An attempt is judged: the reader is back where it began.
  useIsoLayoutEffect(() => {
    if (resultFrom === undefined || !offsets.has(resultFrom)) return;
    setPeek(null);
    aim.current = null;
    stand(resultFrom, false);
  }, [resultFrom, offsets, stand]);
  useEffect(() => {
    if (found === null) return;
    const timer = setTimeout(() => setFound(null), 4000);
    return () => clearTimeout(timer);
  }, [found]);
  useEffect(() => {
    if (live || resultFrom !== undefined) return;
    const timer = setTimeout(() => rememberPlace(at.surah, at.verse, pageOf(at.surah, at.verse)), DWELL_MS);
    return () => clearTimeout(timer);
  }, [at, live, resultFrom]);

  const here = pageOf(surahNumber, offsets.has(at.verse) && at.surah === surahNumber ? at.verse : ayat[0].number);
  const first = openAt(peek ?? here, across);
  const box = useRef<HTMLDivElement>(null);
  const shown = useRef<number | null>(null);
  // The page is seen to turn: over it as it was, and by the finger if it is held.
  const stage = useRef<HTMLDivElement>(null);
  const leaf = useRef<Turning | null>(null);
  const old = useRef<{ first: number; pages: Still[] } | null>(null);
  const [held, setHeld] = useState<{ open: Open; by: Grip } | null>(null);
  const holding = useRef<HTMLDivElement>(null);
  const touch = useRef<[number, number] | null>(null);
  /** Lay everything down at once: the leaf, and the finger's hold on it. */
  const drop = () => {
    leaf.current?.end();
    finger.current = null;
    touch.current = null;
    setHeld(null);
  };
  const finger = useRef<Grip | null>(null);
  const { open, failed, retry } = useOpenPages(first, across, lang, () => {
    if (box.current && shown.current !== null && shown.current !== first && finger.current?.to !== first && !calm()) old.current = { first: shown.current, pages: stills(box.current) };
  });

  // The verse being read, by the Sheikh or by the reader.
  const activeVerse = useMemo(() => {
    if (activeIndex === undefined) return lit;
    let verse = ayat[0].number;
    for (const [v, o] of offsets) {
      if (o.from > activeIndex) break;
      verse = v;
    }
    return verse;
  }, [activeIndex, lit, offsets, ayat]);
  useEffect(() => {
    if (activeVerse === undefined) return;
    // Someone who turned ahead of the voice keeps that page, and its name in the bar.
    const ahead = peeked.current !== null && openAt(pageOf(surahNumber, activeVerse), across) < peeked.current;
    stand(activeVerse, true, !ahead);
    if (!ahead) setPeek(null);
  }, [activeVerse, surahNumber, across, stand]);

  // Turning. Within the passage while something is being recited or shown
  // about it; otherwise through the whole book, from surah to surah.
  const total = SURAHS[surahNumber - 1].ayahCount;
  const bound = live || resultFrom !== undefined || ayat.length < total;
  const target = (from: number, way: 1 | -1): number | null => {
    const next = turned(from, across, way);
    if (next === null || !bound) return next;
    const lo = openAt(pageOf(surahNumber, ayat[0].number), across);
    const hi = openAt(pageOf(surahNumber, ayat[ayat.length - 1].number), across);
    return next < lo || next > hi ? null : next;
  };
  const lies = useRef(first);
  lies.current = first;
  const land = (next: number) => {
    aim.current = next;
    void loadPages(next, Math.min(PAGE_COUNT, next + across - 1))
      .catch(() => [] as Page[])
      .then((pages) => {
        if (aim.current !== next) return;
        const own = bound ? versesOn(pages).find((v) => v.surah === surahNumber && offsets.has(v.verse)) : undefined;
        const to = own ?? arriveAt(next, pages, surahNumber);
        setPeek(null);
        if (to.surah === surahNumber) {
          if (lies.current === next) aim.current = null;
          // Turned back before the next surah's text had come: it is not wanted any more.
          if (getReading().surah !== surahNumber) setReading({ surah: surahNumber, verse: undefined });
          onTurn?.(to.verse);
          return stand(to.verse, resultFrom === undefined);
        }
        rememberPlace(to.surah, to.verse, next);
        setReading({ surah: to.surah, verse: undefined });
      });
  };
  const turn = (way: 1 | -1) => {
    const next = target(live ? first : (aim.current ?? first), way);
    if (next === null) return;
    if (!live) return land(next);
    if (next !== openAt(here, across)) return setPeek(next);
    // Back on the page being read: nothing is looked ahead to any more.
    setPeek(null);
    stand(at.verse, false);
  };
  // The voice stops while another page is open: that page is where the reader is.
  const wasLive = useRef(live);
  useIsoLayoutEffect(() => {
    if (wasLive.current === live) return;
    wasLive.current = live;
    if (live) aim.current = null;
    else if (peek !== null && resultFrom === undefined) land(peek);
  });
  const turnRef = useRef(turn);
  turnRef.current = turn;

  const followed = useRef<{ verse: number; word: Element } | null>(null);
  const [refit, setRefit] = useState(0);
  useIsoLayoutEffect(() => {
    const el = box.current;
    if (!el || !open) return;
    const sheets = el.querySelectorAll<HTMLElement>(".mpage");
    if (settings.largeText) for (const s of el.querySelectorAll<HTMLElement>(".mtext")) s.style.fontSize = "";
    else fit(el);
    const before = shown.current;
    shown.current = open.first;
    if (aim.current === open.first) aim.current = null;
    onOpen?.(open.first, open.first + open.pages.length - 1);
    if (before === null || before === open.first) return;
    // Turned by somebody else (the Sheikh, a key): the finger holds a page that is gone.
    if (finger.current && finger.current.to !== open.first) drop();
    el.scrollTop = 0;
    followed.current = null;
    const bar = document.querySelector(".page-header")?.getBoundingClientRect().bottom ?? 0;
    const top = el.getBoundingClientRect().top;
    if (top < bar && !document.querySelector("[data-results]")) window.scrollTo({ top: window.scrollY + top - bar });
    const was = old.current;
    old.current = null;
    // The finger has turned it already.
    if (calm() || finger.current?.to === open.first) return;
    const way = open.first > before ? 1 : -1;
    const now = stage.current && was?.first === before && Math.abs(open.first - before) === open.across ? stills(el) : [];
    if (was && now.length && now.length === was.pages.length) {
      leaf.current?.end();
      leaf.current = turning(stage.current!, was.pages, now, way, view());
      void leaf.current.run(1);
      return;
    }
    // Further off than the next page: it slides in from the side it lies on.
    const from = -way;
    for (const s of sheets) s.animate([{ transform: `translateX(${from * 8}%)`, opacity: 0.2 }, { transform: "none", opacity: 1 }], { duration: 280, easing: "cubic-bezier(.23,1,.32,1)" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, settings.largeText]);
  // The bar names the page that is looked at, not the one being read.
  useIsoLayoutEffect(() => {
    if (peek === null || !open || open.first !== peek) return;
    const own = versesOn(open.pages).find((v) => v.surah === surahNumber && offsets.has(v.verse));
    if (own) setReaderPosition(surahNumber, own.verse, pageOf(surahNumber, own.verse));
  }, [peek, open, surahNumber, offsets]);
  useEffect(() => {
    const el = box.current;
    if (!el || settings.largeText) return;
    let raf = 0;
    // New letters or a new width move every verse, so its place is found anew.
    // A height alone (the phone's address bar) must not pull the page back.
    let place = false;
    const again = (moved = true) => {
      place ||= moved;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const was = el.querySelector<HTMLElement>(".mtext")?.style.fontSize;
        fit(el);
        if (place && el.querySelector<HTMLElement>(".mtext")?.style.fontSize !== was) {
          followed.current = null;
          setRefit((n) => n + 1);
        }
        place = false;
      });
    };
    const type = () => again();
    let size = "";
    const ro = new ResizeObserver(() => {
      const now = `${el.clientWidth}x${el.clientHeight}`;
      if (size && now !== size) again(now.split("x")[0] !== size.split("x")[0]);
      size = now;
    });
    ro.observe(el);
    // A typeface that arrives late changes every width.
    document.fonts?.ready.then(type).catch(() => {});
    document.fonts?.addEventListener?.("loadingdone", type);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.fonts?.removeEventListener?.("loadingdone", type);
    };
  }, [open === null, settings.largeText]); // eslint-disable-line react-hooks/exhaustive-deps

  // Where the page is longer than the screen, the verse (and in it the word)
  // being read stays in sight, unless the reader has scrolled away from it to look at something.
  useEffect(() => {
    const el = box.current;
    if (!el || !open || resultFrom !== undefined || peek !== null) return;
    const verse = activeVerse ?? at.verse;
    const words = el.querySelectorAll<HTMLElement>(`[data-sv="${surahNumber}:${verse}"] .word`);
    if (!words.length) return;
    // What the bars leave of the screen, or of the page's own box.
    const sheet = el.getBoundingClientRect();
    const top = Math.max(document.querySelector(".page-header")?.getBoundingClientRect().bottom ?? 0, 0);
    const foot = document.querySelector(".book-bar")?.getBoundingClientRect().top ?? window.innerHeight;
    const floor = getComputedStyle(el).overflowY === "auto" ? Math.min(sheet.bottom, foot) : foot;
    const seen = (e: Element) => {
      const r = e.getBoundingClientRect();
      return r.top >= top - 4 && r.bottom <= floor + 4;
    };
    const now = el.querySelector<HTMLElement>(".word-active");
    const word = now ?? words[0];
    const last = followed.current;
    const next = last?.verse !== verse;
    followed.current = { verse, word };
    if (last?.word.isConnected && last.word !== word && ![...el.querySelectorAll(`[data-sv="${surahNumber}:${last.verse}"] .word`)].some(seen)) return;
    if (seen(word) && (!next || seen(words[words.length - 1]))) return;
    word.scrollIntoView({ block: "start", behavior: last?.word.isConnected && !calm() ? "smooth" : "auto" });
  }, [open, at, activeVerse, activeIndex, surahNumber, resultFrom, peek, refit]);

  // Arrow keys, and a stroke with the finger: the book opens from the right.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key !== "ArrowLeft" && e.key !== "ArrowRight") || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
      if (document.querySelector("[role=dialog]") || (e.target instanceof Element && e.target.closest("input, select, textarea, [role=tablist], [role=radiogroup]"))) return;
      turnRef.current(e.key === "ArrowLeft" ? 1 : -1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  // The leaf follows the finger. The page beneath has to be there to be seen,
  // so it is laid out unseen first; without it the turn waits for the release.
  const letGo = (turnIt: boolean) => {
    const f = finger.current;
    const paper = leaf.current;
    if (!f || f.done) return false;
    if (held?.by !== f || !paper) {
      drop();
      return false;
    }
    f.done = true;
    const over = () => {
      paper.end();
      if (finger.current === f) finger.current = null;
      setHeld((h) => (h?.by === f ? null : h));
    };
    if (turnIt) {
      f.to = held.open.first;
      turn(f.way);
    }
    // The real page is there long before the leaf has come down.
    void paper.run(turnIt ? 1 : 0, "release").then(over);
    return turnIt;
  };
  const onTouchMove = (e: React.TouchEvent) => {
    const from = touch.current;
    if (!from || e.touches.length !== 1 || calm()) return;
    const dx = e.touches[0].clientX - from[0];
    const dy = e.touches[0].clientY - from[1];
    let f = finger.current;
    // A leaf that is coming down is no longer held: this is a new grip.
    if (!f || f.done) {
      const sel = document.getSelection();
      if (Math.abs(dx) < 10 || Math.abs(dx) < 1.5 * Math.abs(dy) || (sel && !sel.isCollapsed)) return;
      const way = dx > 0 ? 1 : -1;
      const next = target(live ? first : (aim.current ?? first), way);
      if (next === null || shown.current !== first) return;
      drop();
      touch.current = from;
      f = finger.current = { x: e.touches[0].clientX, way, by: 0, to: 0, done: false };
      const mine = f;
      openPages(next, across, lang)
        .then((o) => finger.current === mine && !mine.done && setHeld({ open: o, by: mine }))
        .catch(() => {});
    }
    f.by = Math.max(0, (f.way * (e.touches[0].clientX - f.x)) / (0.9 * (box.current?.clientWidth ?? 360)));
    if (held?.by === f) leaf.current?.at(f.by);
  };
  useIsoLayoutEffect(() => {
    const el = holding.current;
    const f = finger.current;
    if (!held || !el || held.by !== f || !box.current || !stage.current) return;
    const r = box.current.getBoundingClientRect();
    const v = view();
    Object.assign(el.style, { left: `${r.left}px`, top: `${Math.max(r.top, v.top)}px`, width: `${r.width}px`, height: getComputedStyle(box.current).overflowY === "auto" ? `${r.height}px` : "auto" });
    if (settings.largeText === false) fit(el);
    leaf.current = turning(stage.current, stills(box.current), stills(el), f.way, v);
    leaf.current.at(f.by);
  }, [held]);
  // A leaf is cut to the size the screen had.
  useEffect(() => {
    let width = window.innerWidth;
    const onResize = () => {
      if (window.innerWidth === width) return;
      width = window.innerWidth;
      drop();
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      leaf.current?.end();
    };
  }, []);
  const onTouchStart = (e: React.TouchEvent) => {
    const p = e.touches[0];
    // The outermost edge belongs to the phone's own way back.
    touch.current = e.touches.length === 1 && p.clientX > 24 && p.clientX < window.innerWidth - 24 ? [p.clientX, p.clientY] : null;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const from = touch.current;
    touch.current = null;
    const sel = document.getSelection();
    if (!from || (sel && !sel.isCollapsed)) return void letGo(false);
    const dx = e.changedTouches[0].clientX - from[0];
    const dy = e.changedTouches[0].clientY - from[1];
    const grip = finger.current?.done ? null : finger.current;
    const far = Math.abs(dx) > 50 && (grip ? Math.sign(dx) === grip.way : Math.abs(dx) > 2 * Math.abs(dy));
    if (!letGo(far) && far) turn(dx > 0 ? 1 : -1);
  };

  const band = lit ?? found;
  const sheets = (o: Open) =>
    o.pages.map((lines, i) => (
      <MushafPage
        key={o.first + i}
        page={o.first + i}
        lines={lines}
        texts={o.texts}
        large={settings.largeText}
        strict={strict}
        surahNumber={surahNumber}
        refIndex={refIndex}
        statuses={statuses}
        remarks={remarks}
        showTajweed={coloured}
        tajweedAll={settings.tajweedAll}
        activeIndex={activeIndex}
        maskLevel={maskLevel}
        revealed={revealed}
        onReveal={onReveal}
      />
    ));


  return (
    <div className={`book ${solo ? "book-solo" : ""} ${strict ? "reciting" : ""}`}>
      {band !== null && <style>{`.mpage [data-sv="${surahNumber}:${band}"], .mpage [data-sv="${surahNumber}:${band}"] > * { background: rgb(var(--c-paper-deep)); }`}</style>}
      {beside && <div className="book-beside">{beside}</div>}
      <div ref={box} className="book-pages mushaf" onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} onTouchCancel={() => letGo(false)}>
        {failed && (!open || open.first !== first) ? (
          <div role="alert" className="mpage grid place-content-center gap-4 text-center text-lg" dir="ltr">
            <p>{t("Sidan gick inte att hämta. Kontrollera internet.", "The page could not be fetched. Check the internet.")}</p>
            <button onClick={retry} className="btn-outline">
              {t("Försök igen", "Try again")}
            </button>
          </div>
        ) : open ? (
          sheets(open)
        ) : (
          Array.from({ length: across }, (_, i) => <div key={i} className="mpage" aria-busy="true" />)
        )}
      </div>
      {held && (
        <div ref={holding} {...INERT} className="book-pages mushaf book-held">
          {sheets(held.open)}
        </div>
      )}
      <div ref={stage} {...INERT} className="book-stage" />
      {open && (meaning || coloured) && (
        <div className={`book-meaning ${beside || solo ? "lg:hidden" : ""}`}>
          {coloured && <PageColours open={open} />}
          {meaning && <Meanings open={open} surah={surahNumber} verse={lit ?? found ?? at.verse} words={settings.showTranslation && maskLevel < 2 ? settings.translationLang : null} sounds={settings.showTranslit && maskLevel === 0} />}
        </div>
      )}
      <div className="book-bar">
        <button onClick={() => turn(1)} disabled={target(first, 1) === null} aria-label={t("Nästa sida", "Next page")} className="page-btn">
          <Icon name="back" />
        </button>
        {children}
        <button onClick={() => turn(-1)} disabled={target(first, -1) === null} aria-label={t("Förra sidan", "Previous page")} className="page-btn">
          <Icon name="chevron" />
        </button>
      </div>
    </div>
  );
}

/** What the colours on the open pages mean. */
const PageColours = memo(function PageColours({ open }: { open: Open }) {
  const t = useT();
  const words = useMemo(() => wordsOn(open.pages, open.texts), [open]);
  return <ColourNotes key={open.first} words={words} title={open.across === 2 ? t("Färgerna på sidorna", "The colours on these pages") : t("Färgerna på sidan", "The colours on this page")} />;
});

/** What the verses on the open pages mean, and how they are pronounced. */
const Meanings = memo(function Meanings({ open, surah, verse, words, sounds }: { open: Open; surah: number; verse: number; words: Lang | null; sounds: boolean }) {
  const t = useT();
  const list = useMemo(() => versesOn(open.pages), [open]);
  const now = useRef<HTMLLIElement>(null);
  useEffect(() => {
    // Only where the list scrolls by itself, beside the page.
    const el = now.current;
    const box = el?.closest<HTMLElement>(".book-meaning");
    if (!el || !box || getComputedStyle(box).overflowY !== "auto") return;
    const key = box.querySelector<HTMLElement>(".colour-notes-few")?.offsetHeight ?? 16;
    box.scrollTo({ top: el.offsetTop - key, behavior: calm() ? "auto" : "smooth" });
  }, [verse, open]);
  return (
    <section aria-label={t("Betydelse", "Meaning")}>
      <h2 className="book-meaning-title">{words ? t("Betydelse", "Meaning") : t("Uttal", "Pronunciation")}</h2>
      <ol>
        {list.map((v, i) => {
          const a = open.texts.get(v.surah)?.ayat[v.verse - 1];
          if (!a) return null;
          const on = v.surah === surah && v.verse === verse;
          return (
            <Fragment key={`${v.surah}:${v.verse}`}>
            {(i === 0 || list[i - 1].surah !== v.surah) && list[0].surah !== list[list.length - 1].surah && <li className="!block font-serif text-2xl">{SURAHS[v.surah - 1].transliteration}</li>}
            <li ref={on ? now : undefined} className={on ? "bg-paper-deep" : ""}>
              <span className="text-base leading-[1.9] text-ink/70">{v.verse}</span>
              <div className="min-w-0">
                {sounds && a.translit && <p className="mb-1.5 text-lg italic leading-relaxed text-ink/70">{a.translit}</p>}
                {words && (
                  <p lang={words} className="text-[19px] leading-relaxed lg:text-xl lg:leading-relaxed">
                    {a.translation}
                  </p>
                )}
                {words && a.notes && (
                  <details className="text-sm text-ink/70">
                    <summary className="inline-flex min-h-12 cursor-pointer items-center text-emerald-bright">{t("Översättarens noter", "The translator's notes")}</summary>
                    <p lang={words} className="whitespace-pre-line pb-2">
                      {a.notes}
                    </p>
                  </details>
                )}
              </div>
            </li>
            </Fragment>
          );
        })}
      </ol>
      {words && <p className="px-3 py-4 text-sm text-ink/70">{t("Översättning", "Translation")}: {translationOf(words).by}</p>}
    </section>
  );
});
