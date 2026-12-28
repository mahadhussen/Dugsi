"use client";

import { useEffect, useState } from "react";
import type { Reciter } from "@/lib/audio-quran";
import { cachedPhoto, fetchPhoto } from "@/lib/reciter-photo";

function initials(r: Reciter): string {
  // First letters of the first two Arabic words, e.g. "مش" — or Latin initials.
  const parts = r.arabicName.replace(/[-–—]/g, " ").split(/\s+/).filter(Boolean);
  if (parts.length >= 1) return parts.slice(0, 2).map((p) => p[0]).join("");
  return r.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join("");
}

/**
 * Portrait when Wikipedia has one (loaded lazily, cached for a month), otherwise
 * a monogram medallion.
 */
export default function ReciterAvatar({ reciter, size = 44, className = "" }: { reciter: Reciter; size?: number; className?: string }) {
  const article = reciter.wikipedia;
  // The kept portrait is read after the first paint: the page was written
  // without it, and React must find what was written.
  const [photo, setPhoto] = useState<string | null | undefined>(article ? undefined : null);
  useEffect(() => {
    if (!article) return;
    let cancelled = false;
    const hit = cachedPhoto(article);
    if (hit !== undefined) {
      setPhoto(hit);
      return;
    }
    void fetchPhoto(article).then((u) => !cancelled && setPhoto(u));
    return () => {
      cancelled = true;
    };
  }, [article]);

  const style = { width: size, height: size, fontSize: size * 0.4 };
  if (photo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={photo}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        onError={() => setPhoto(null)}
        className={`shrink-0 rounded-full object-cover ring-1 ring-ink/10 ${className}`}
        style={style}
      />
    );
  }
  return (
    <span
      aria-hidden
      className={`ayah inline-grid shrink-0 place-items-center rounded-full bg-paper-deep font-semibold text-emerald-bright ring-1 ring-ink/10 ${className}`}
      style={{ ...style, lineHeight: 1 }}
    >
      {initials(reciter)}
    </span>
  );
}
