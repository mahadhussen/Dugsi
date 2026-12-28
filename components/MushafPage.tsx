"use client";

import { memo } from "react";
import type { Surah } from "@/lib/quran/types";
import { isSegments, type Page } from "@/lib/quran/layout";
import { useSettings } from "@/lib/settings";
import { FAMILIES, wordColour } from "@/lib/tajweed/rules";
import { isMaskedSlot } from "@/lib/hifz";
import { AyahMarker, SurahBanner, Basmala } from "./MushafOrnaments";
import { WordSpan, type ViewStatus } from "./WordSpan";

export interface MushafPageProps {
  page: number;
  lines: Page;
  /** Text of every surah that appears on the page. */
  texts: Map<number, Surah>;
  /** Larger letters: the lines run on instead of keeping to the print. */
  large: boolean;
  /** Reciting: words of another surah, or outside the passage, are paler. */
  strict: boolean;
  /** The surah being read or recited. */
  surahNumber: number;
  /** Global word index for a word of the current surah, or undefined when the
   *  word is outside the verses being practised. */
  refIndex: (ayah: number, word: number) => number | undefined;
  statuses?: Record<number, ViewStatus>;
  /** Words with a tajweed remark after reciting. */
  remarks?: ReadonlySet<number>;
  showTajweed: boolean;
  /** A colour for every rule, instead of three. */
  tajweedAll: boolean;
  activeIndex?: number;
  maskLevel: number;
  revealed?: Set<number>;
  onReveal?: (refIndex: number) => void;
}

/**
 * One page of the printed mushaf: 15 lines (8 on the first two pages), every
 * word on the line the Complex printed it on. Lines are spread to the page
 * edges like the printed text; a surah's last line and the framed first pages
 * are centred. How large the letters can be is worked out by BookView.
 */
function MushafPageInner(p: MushafPageProps) {
  const hasFeedback = !!p.statuses;

  return (
    <div className={`mpage ${p.page <= 2 ? "mpage-short" : ""} ${p.large ? "mpage-large" : ""}`} data-page={p.page}>
      <div className="mtext" lang="ar" dir="rtl">
      {p.lines.map((line, li) => {
        if (!isSegments(line)) {
          return line[0] === "h" ? (
            <SurahBanner key={li} surahNumber={line[1]} />
          ) : (
            <Basmala key={li} text={p.texts.get(1)?.ayat[0]} />
          );
        }
        // Centre the framed first pages and a surah's closing line.
        const centred =
          p.page <= 2 || line.some(([s, a, , , m]) => m === 1 && a === (p.texts.get(s)?.ayat.length ?? -1));
        return (
          <div key={li} className={`mline mline-t ${centred ? "mline-c" : ""}`}>
            {line.map(([s, a, w0, w1, m]) => {
              const ayah = p.texts.get(s)?.ayat[a - 1];
              if (!ayah) return null;
              const nodes = [];
              for (let w = w0; w < w1; w++) {
                const word = ayah.words[w];
                if (!word) continue;
                const idx = s === p.surahNumber ? p.refIndex(a, w) : undefined;
                if (idx === undefined) {
                  nodes.push(
                    <span key={w} className={`word ${p.strict ? "word-far" : (p.showTajweed && wordColour(word.rules ?? [], p.tajweedAll)) || ""}`}>
                      {word.uthmani}
                    </span>,
                    " ",
                  );
                  continue;
                }
                const status = p.statuses?.[idx];
                const said = status === "correct" || status === "close";
                const masked = p.maskLevel > 0 && isMaskedSlot(idx, p.maskLevel) && !p.revealed?.has(idx) && !said;
                nodes.push(
                  <WordSpan
                    key={w}
                    text={word.uthmani}
                    translit={word.translit}
                    masked={masked}
                    onReveal={() => p.onReveal?.(idx)}
                    colorClass={!hasFeedback && p.showTajweed ? wordColour(word.rules ?? [], p.tajweedAll) : null}
                    status={status}
                    active={p.activeIndex === idx}
                    remark={p.remarks?.has(idx)}
                    space={false}
                  />,
                  " ",
                );
              }
              if (m) nodes.push(<AyahMarker key="m" surah={s} verse={a} />, " ");
              return (
                <span key={`${s}:${a}:${w0}`} className="contents" data-sv={`${s}:${a}`}>
                  {nodes}
                </span>
              );
            })}
          </div>
        );
      })}
      </div>
      {p.showTajweed && !p.tajweedAll && !p.strict && p.maskLevel === 0 ? (
        <div className="mpage-foot">
          <ColourKey />
          <p className="mpage-num">{p.page}</p>
        </div>
      ) : (
        <p className="mpage-num">{p.page}</p>
      )}
    </div>
  );
}

/** What the three colours are, at the foot of the page as in a printed mushaf. */
function ColourKey() {
  const { lang } = useSettings();
  return (
    <ul>
      {FAMILIES.map((f) => (
        <li key={f.id} style={{ color: f.swatch }}>
          <span aria-hidden className="h-2 w-2 rounded-full bg-current" />
          {f[lang].key}
        </li>
      ))}
    </ul>
  );
}

/** Re-render a page only when something on *this* page changed. */
function pageEqual(prev: MushafPageProps, next: MushafPageProps): boolean {
  if (
    prev.page !== next.page ||
    prev.lines !== next.lines ||
    prev.texts !== next.texts ||
    prev.large !== next.large ||
    prev.strict !== next.strict ||
    prev.surahNumber !== next.surahNumber ||
    prev.refIndex !== next.refIndex ||
    prev.showTajweed !== next.showTajweed ||
    prev.tajweedAll !== next.tajweedAll ||
    prev.maskLevel !== next.maskLevel ||
    prev.onReveal !== next.onReveal ||
    !!prev.statuses !== !!next.statuses ||
    !!prev.remarks !== !!next.remarks
  )
    return false;
  // Indexes of this page's own words.
  let lo = Number.MAX_SAFE_INTEGER;
  let hi = -1;
  for (const line of next.lines) {
    if (!isSegments(line)) continue;
    for (const [s, a, w0, w1] of line) {
      if (s !== next.surahNumber || w1 <= w0) continue;
      const first = next.refIndex(a, w0);
      const last = next.refIndex(a, w1 - 1);
      if (first !== undefined && first < lo) lo = first;
      if (last !== undefined && last > hi) hi = last;
    }
  }
  if (hi < lo) return true; // nothing of the current surah on this page
  const inRange = (i: number | undefined) => i !== undefined && i >= lo && i <= hi;
  if ((inRange(prev.activeIndex) || inRange(next.activeIndex)) && prev.activeIndex !== next.activeIndex) return false;
  for (let i = lo; i <= hi; i++) {
    if (prev.statuses?.[i] !== next.statuses?.[i]) return false;
    if (prev.remarks?.has(i) !== next.remarks?.has(i)) return false;
    if (next.maskLevel > 0 && (prev.revealed?.has(i) ?? false) !== (next.revealed?.has(i) ?? false)) return false;
  }
  return true;
}

const MushafPage = memo(MushafPageInner, pageEqual);
export default MushafPage;
