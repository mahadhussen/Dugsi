"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n";
import { SURAHS } from "@/lib/quran";
import { getPlace, type Place } from "@/lib/reader-store";
import { setReading, useReading } from "@/lib/reading-store";
import { Icon } from "./Icon";
import PageHeader from "./PageHeader";
import { Finder } from "./SurahPicker";

/** The contents of the book: every surah and the page it begins on. */
export default function SurahIndex() {
  const t = useT();
  const router = useRouter();
  const { surah } = useReading();
  const [place, setPlace] = useState<Place | null>(null);
  useEffect(() => setPlace(getPlace()), []);
  const go = (id: number, verse?: number) => {
    setReading({ surah: id, verse: verse ?? (id === place?.surah ? undefined : 1), range: null });
    router.push("/quran/");
  };
  return (
    <>
      <PageHeader title={t("Koranen", "The Quran")} />
      <main>
        {place && (
          <div className="px-[var(--gutter)] pb-3 lg:pt-5">
            <Link href="/quran/" onClick={() => setReading({ surah: place.surah, verse: place.verse, range: null })} className="press flex min-h-[72px] items-center gap-4 rounded-2xl bg-emerald px-5 py-3 text-white">
              <Icon name="book" />
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-semibold leading-snug">{t("Fortsätt läsa", "Continue reading")}</span>
                <span className="block truncate text-base">
                  {SURAHS[place.surah - 1].transliteration}, {t("sida", "page")} {place.page}
                </span>
              </span>
              <Icon name="chevron" />
            </Link>
          </div>
        )}
        <Finder current={surah} onOpen={go} page />
      </main>
    </>
  );
}
