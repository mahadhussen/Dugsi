"use client";

import { t } from "@/lib/i18n";
import { surahMeta } from "@/lib/quran";
import type { Ayah } from "@/lib/quran/types";
import { Icon } from "./Icon";
import { toggleVerse, usePlayingVerse, verseKey } from "@/lib/verse-player";

function toArabicNumeral(n: number): string {
  return String(n).replace(/[0-9]/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);
}

/**
 * End-of-ayah marker: an eight-lobed rosette drawn in the page's ink, with the
 * verse number inside, like the printed mushaf. Tapping it plays the verse.
 */
export function AyahMarker({ surah, verse }: { surah: number; verse: number }) {
  const playing = usePlayingVerse() === verseKey(surah, verse);
  // Eight scallops around a circle.
  const lobes: string[] = [];
  const R = 15;
  const r = 3.2;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    lobes.push(`${(20 + Math.cos(a) * R).toFixed(2)},${(20 + Math.sin(a) * R).toFixed(2)}`);
  }
  return (
    <button
      type="button"
      onClick={() => toggleVerse(surah, verse)}
      title={playing ? t("Stoppa", "Stop") : t("Lyssna på versen", "Hear this verse")}
      aria-label={playing ? t(`Stoppa vers ${verse}`, `Stop verse ${verse}`) : t(`Lyssna på vers ${verse}`, `Hear verse ${verse}`)}
      className={`ayah-marker ${playing ? "text-emerald-bright" : "text-paper-ink"}`}
    >
      <svg viewBox="0 0 40 40" aria-hidden>
        <circle cx="20" cy="20" r="15.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
        {lobes.map((p, i) => {
          const [x, y] = p.split(",").map(Number);
          return <circle key={i} cx={x} cy={y} r={r} fill="rgb(var(--c-paper))" stroke="currentColor" strokeWidth="1.1" />;
        })}
        <circle cx="20" cy="20" r="12.3" fill="rgb(var(--c-paper))" stroke="currentColor" strokeWidth="0.9" />
        <text
          x="20"
          y="20"
          textAnchor="middle"
          dominantBaseline="central"
          fontFamily="var(--font-arabic)"
          fontSize={String(verse).length > 2 ? 11 : 13}
          fill="currentColor"
        >
          {toArabicNumeral(verse)}
        </text>
      </svg>
    </button>
  );
}

/** The name of the surah between two gold lines, as the mushaf sets it apart. */
export function SurahBanner({ surahNumber }: { surahNumber: number }) {
  const meta = surahMeta(surahNumber);
  if (!meta) return null;
  return (
    <div className="mline mline-h">
      <Icon name="rosette" className="h-[0.6em] w-[0.6em]" />
      <span>{meta.nameArabic}</span>
      <Icon name="rosette" className="h-[0.6em] w-[0.6em]" />
    </div>
  );
}

/** The basmala over a surah, in the words of the text itself. */
export function Basmala({ text }: { text?: Ayah }) {
  return <div className="mline mline-b">{text?.words.map((w) => w.uthmani).join(" ")}</div>;
}
