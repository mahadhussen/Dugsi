"use client";

import { t } from "@/lib/i18n";
import type { WordStatus } from "@/lib/align";

/** A word's mark on the page: a judgement, or "reading" (passed while
 *  reciting, not judged yet) with the step at which it lit up. */
export type ViewStatus = WordStatus | `reading${0 | 1 | 2 | 3 | 4 | 5 | 6 | 7}`;

const statusClass: Record<WordStatus, string> = {
  correct: "word-correct",
  close: "word-close",
  wrong: "word-wrong",
  missing: "word-missing",
  unclear: "word-unclear",
};
const classOf = (s: ViewStatus) => (s.startsWith("reading") ? `word-reading rd${s.slice(7)}` : statusClass[s as WordStatus]);

export interface WordSpanProps {
  text: string;
  translit?: string;
  /** Hidden for memorisation: renders as an empty ruled slot; tap to reveal. */
  masked?: boolean;
  onReveal?: () => void;
  /** Tajweed colour class (when no recitation feedback is shown). */
  colorClass?: string | null;
  status?: ViewStatus;
  active?: boolean;
  /** A tajweed remark: a mark under the word, whatever its colour. */
  remark?: boolean;
  /** Follow the word with a space (flowing text); off inside a mushaf line. */
  space?: boolean;
  /** "surah:verse", so a text selection can be turned into verses to play. */
  sv?: string;
}

/** One Quran word as it appears on the page, with its recitation marks. */
export function WordSpan({ text, translit, masked, onReveal, colorClass, status, active, remark, space = true, sv }: WordSpanProps) {
  const sp = space ? " " : "";
  if (masked) {
    return (
      <span className="word word-mask" data-sv={sv} onClick={onReveal} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onReveal?.())} role="button" tabIndex={0} aria-label={t("Gömt ord, tryck för att visa", "Hidden word, tap to show")}>
        {text}
        {sp}
      </span>
    );
  }
  return (
    <span className={`word ${colorClass ?? ""} ${status ? classOf(status) : ""} ${active ? "word-active" : ""} ${remark ? "word-remark" : ""}`} title={translit} data-sv={sv}>
      {text}
      {remark && <span className="sr-only"> ({t("anmärkning om tajwid", "tajweed remark")})</span>}
      {sp}
    </span>
  );
}
