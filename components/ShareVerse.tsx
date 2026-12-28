"use client";

import { useEffect, useState } from "react";
import { Icon } from "./Icon";
import { useSettings } from "@/lib/settings";
import { renderVerseImage } from "@/lib/quran/verse-image";
import { arabicNumber, verseReference, type VerseContent } from "@/lib/quran/verse-text";

interface Picture {
  file: File;
  url: string;
  width: number;
  height: number;
}

/** The verse as a picture: see it, then share it or keep it. Shown inside the
 *  verse sheet. */
export default function ShareVerse({ verse, onBack }: { verse: VerseContent; onBack: () => void }) {
  const [dark, setDark] = useState(useSettings().theme === "dark");
  const [translated, setTranslated] = useState(true);
  const [picture, setPicture] = useState<Picture | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // The picture is made before the button is tapped: a phone only opens its
  // share sheet straight from a tap.
  useEffect(() => {
    let cancelled = false;
    let url = "";
    setPicture(null);
    setFailed(false);
    renderVerseImage(
      {
        arabic: verse.arabic,
        number: arabicNumber(verse.verse),
        translation: translated ? { text: verse.translation, notes: verse.notes, by: verse.by } : undefined,
        reference: verseReference(verse.surah, verse.verse),
      },
      dark,
    )
      .then(({ blob, width, height }) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        const name = `dugsi-${verse.surah}-${verse.verse}.png`;
        setPicture({ file: new File([blob], name, { type: "image/png" }), url, width, height });
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [verse, dark, translated, attempt]);

  const canShare = !!picture && typeof navigator.canShare === "function" && navigator.canShare({ files: [picture.file] });
  const share = () => {
    if (!picture) return;
    void navigator.share({ files: [picture.file] }).catch(() => {
      /* closed without sharing */
    });
  };

  return (
    <>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
        <button onClick={onBack} autoFocus className="flex min-h-[2.75rem] items-center gap-2 text-base font-semibold text-emerald-bright">
          <Icon name="back" className="h-5 w-5" />
          Back to the verse
        </button>
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Colours of the picture">
          {[false, true].map((d) => (
            <button
              key={String(d)}
              onClick={() => setDark(d)}
              aria-pressed={dark === d}
              className={`flex min-h-[3rem] items-center justify-center gap-2 rounded-xl border text-base font-semibold ${dark === d ? "border-emerald-bright bg-paper-deep text-emerald-bright" : "border-ink/15 text-ink/70"}`}
            >
              <Icon name={d ? "moon" : "sun"} className="h-5 w-5" />
              {d ? "Dark" : "Light"}
            </button>
          ))}
        </div>
        <label className="flex min-h-[3rem] cursor-pointer items-center gap-3 text-base font-semibold text-ink">
          <input type="checkbox" checked={translated} onChange={(e) => setTranslated(e.target.checked)} className="h-6 w-6 accent-[#12735a]" />
          With translation
        </label>
        <div aria-live="polite">
          {picture ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={picture.url}
              width={picture.width}
              height={picture.height}
              alt={`Picture of ${verseReference(verse.surah, verse.verse)}${translated ? ", Arabic and translation" : ", Arabic"}`}
              className="h-auto w-full rounded-xl border border-ink/10"
            />
          ) : failed ? (
            <div className="text-center">
              <p className="text-base font-semibold text-bad">The picture could not be made. Check the connection.</p>
              <button onClick={() => setAttempt((a) => a + 1)} className="btn-quiet mt-2">
                Try again
              </button>
            </div>
          ) : (
            <p className="py-10 text-center text-base font-semibold text-ink/70">Making the picture…</p>
          )}
        </div>
      </div>
      <div className="space-y-2 border-t border-ink/10 p-3">
        {picture && !canShare && <p className="text-center text-sm font-normal text-ink/70">This browser cannot share pictures. Save it and send it from your photos or files.</p>}
        <div className={`grid gap-2 ${canShare ? "grid-cols-2" : "grid-cols-1"}`}>
          {canShare && (
            <button onClick={share} className="btn-primary whitespace-nowrap px-2">
              <Icon name="share" className="h-5 w-5" />
              Share image
            </button>
          )}
          {picture ? (
            <a href={picture.url} download={picture.file.name} className={canShare ? "btn-quiet" : "btn-primary"}>
              Save image
            </a>
          ) : (
            <button disabled className="btn-quiet">
              Save image
            </button>
          )}
        </div>
      </div>
    </>
  );
}
