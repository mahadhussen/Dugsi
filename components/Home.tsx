"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { surahMeta } from "@/lib/quran";
import { useReading, setReading, type Mode } from "@/lib/reading-store";
import { getPlace, type Place } from "@/lib/reader-store";
import { useReciter } from "@/lib/reciter-store";
import { STYLE_LABEL } from "@/lib/audio-quran";
import { useAuth } from "@/lib/supabase/AuthProvider";
import { loadStats, type Stats } from "@/lib/supabase/progress";
import { duaNow } from "@/lib/dua/now";
import { getMoment } from "@/lib/dua/moments";
import { TOPICS } from "@/lib/dua/topics";
import { useNow } from "@/lib/use-now";
import ReciterAvatar from "./ReciterAvatar";
import SurahPicker from "./SurahPicker";
import ReciterPicker from "./ReciterPicker";
import SkyHero from "./SkyHero";
import { NavIcon } from "./BottomNav";
import { LogoMark } from "./Logo";
import { TOPIC_ICON } from "./dua/topic-icon";

/**
 * The front door: the sky and the next prayer, the duas for this moment, and
 * the Quran in three steps anyone can follow (a surah, a Sheikh, then Listen
 * or Recite).
 */
export default function Home() {
  const router = useRouter();
  const reading = useReading();
  const { reciter } = useReciter();
  const { user } = useAuth();
  const meta = surahMeta(reading.surah)!;
  const now = useNow();

  const [stats, setStats] = useState<Stats | null>(null);
  useEffect(() => {
    void loadStats(user?.id ?? null).then(setStats);
  }, [user]);

  const go = (mode: Mode) => {
    // Listening starts the surah over; reciting carries on where you were.
    setReading({ mode, verse: mode === "listen" ? 1 : undefined });
    router.push("/quran");
  };
  // Read after mounting: the page is made without knowing the device.
  const [place, setPlace] = useState<Place | null>(null);
  useEffect(() => setPlace(getPlace()), []);

  return (
    <main className="page space-y-8 pb-8 pt-3 lg:pt-[var(--gutter)]">
      <SurahPicker current={reading.surah} onSelect={(id, verse) => {
          if (!verse) return setReading({ surah: id, verse: undefined });
          setReading({ surah: id, verse, range: null, mode: "listen" });
          router.push("/quran");
        }} />
      <ReciterPicker />

      <div>
        <div className="mb-3 flex items-center gap-2.5 lg:sr-only">
          <LogoMark size={36} />
          <h1 className="text-2xl font-extrabold tracking-tight text-ink">Dugsi</h1>
        </div>
        <SkyHero now={now}>
          <DuaForNow now={now} />
        </SkyHero>
      </div>

      <section aria-labelledby="quran-h">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <h2 id="quran-h" className="text-2xl font-extrabold tracking-tight text-ink">
            Learn the Quran
          </h2>
          <button
            onClick={() => window.dispatchEvent(new Event("dugsi:open-picker"))}
            className="flex min-h-12 w-full items-center gap-3 rounded-xl border-2 border-ink/15 bg-surface px-3 text-left text-lg font-semibold text-ink/70 transition-colors hover:border-emerald/50 md:w-96"
          >
            <NavIcon name="search" className="h-6 w-6 shrink-0" />
            Search the Quran
          </button>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-[1fr_1fr_1.1fr]">
          <button
            onClick={() => window.dispatchEvent(new Event("dugsi:open-picker"))}
            aria-label={`Surah ${meta.transliteration}. Change`}
            className="card flex w-full items-center gap-3 p-4 text-left transition-colors hover:border-emerald/50"
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xl font-extrabold leading-tight text-ink">{meta.transliteration}</span>
              <span className="block text-sm font-semibold text-ink/70">
                Surah {meta.id}, {meta.ayahCount} verses
              </span>
            </span>
            <span className="max-w-[40%] shrink-0 truncate font-arabic text-2xl leading-loose text-emerald-bright" dir="rtl" lang="ar">
              {meta.nameArabic}
            </span>
            <NavIcon name="chevron" className="h-6 w-6 shrink-0 text-ink/70" />
          </button>
          <button
            onClick={() => window.dispatchEvent(new Event("dugsi:open-reciters"))}
            aria-label={`Sheikh ${reciter.name}. Change`}
            className="card flex w-full items-center gap-3 p-4 text-left transition-colors hover:border-emerald/50"
          >
            <ReciterAvatar reciter={reciter} size={56} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xl font-extrabold leading-tight text-ink">{reciter.name}</span>
              <span className="block truncate text-sm font-semibold text-ink/70">
                {STYLE_LABEL[reciter.style]}, {reciter.country}
              </span>
            </span>
            <NavIcon name="chevron" className="h-6 w-6 shrink-0 text-ink/70" />
          </button>
          <div className="grid grid-cols-2 gap-3 md:col-span-2 xl:col-span-1">
            <button onClick={() => go("listen")} className="btn-outline h-full min-h-[4.5rem] text-xl">
              <NavIcon name="play" className="h-8 w-8" />
              Listen
            </button>
            <button onClick={() => go("recite")} className="btn-primary h-full min-h-[4.5rem] text-xl">
              <NavIcon name="mic" className="h-8 w-8" />
              Recite
            </button>
          </div>
        </div>
        {place && (place.verse > 1 || place.surah > 1) && (
          <button
            onClick={() => {
              setReading({ surah: place.surah, verse: place.verse, mode: "listen" });
              router.push("/quran");
            }}
            className="mt-3 flex min-h-16 w-full items-center gap-3 rounded-2xl bg-surface px-4 py-2 text-left ring-2 ring-inset ring-ink/10 transition-colors hover:ring-emerald/50"
          >
            <NavIcon name="book" className="h-6 w-6 shrink-0 text-emerald-bright" />
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block font-bold text-ink">Continue where you stopped</span>
              <span className="block truncate text-sm font-semibold text-ink/70">
                {surahMeta(place.surah)!.transliteration}, verse {place.verse}, page {place.page}
              </span>
            </span>
            <NavIcon name="chevron" className="h-6 w-6 shrink-0 text-ink/70" />
          </button>
        )}
        <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2 font-semibold text-ink/70">
          <p>Read aloud and each word turns green, gold or grey.</p>
          <Link href="/progress" className="font-bold text-emerald-bright underline underline-offset-4">
            {stats && stats.totalSessions > 0
              ? `${Math.round(stats.todaySeconds / 60)} min recited today, ${stats.streak} day streak`
              : "Your progress"}
          </Link>
        </div>
      </section>

      <section aria-labelledby="dua-h">
        <h2 id="dua-h" className="text-2xl font-extrabold tracking-tight text-ink">
          Find a dua
        </h2>
        <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-7">
          {TOPICS.map((t) => (
            <li key={t.id}>
              <DuaLink href={`/dua?t=${t.id}`} icon={TOPIC_ICON[t.id]} label={t.title} />
            </li>
          ))}
          <li>
            <DuaLink href="/dua?saved=1" icon="bookmark" label="Saved" />
          </li>
        </ul>
      </section>

      <p className="text-sm font-semibold text-ink/70">
        Free, no ads. With the Quran model ready, your voice stays on your device.{" "}
        <Link href="/about" className="underline underline-offset-2 hover:text-ink">
          About and sources
        </Link>
      </p>
    </main>
  );
}

function DuaLink({ href, icon, label }: { href: string; icon: React.ComponentProps<typeof NavIcon>["name"]; label: string }) {
  return (
    <Link href={href} className="flex min-h-16 items-center gap-3 rounded-2xl bg-surface px-3.5 py-2 font-bold leading-tight text-ink ring-2 ring-inset ring-ink/10 transition-colors hover:ring-emerald/50">
      <NavIcon name={icon} className="h-6 w-6 shrink-0 text-emerald-bright" />
      {label}
    </Link>
  );
}

/** What to say at this time of day, one tap away. */
function DuaForNow({ now }: { now: Date | null }) {
  const minute = now ? Math.floor(now.getTime() / 60_000) : null;
  const moments = useMemo(() => (minute === null ? null : duaNow(new Date(minute * 60_000)).moments), [minute]);
  return (
    <div className="mt-3 grid min-h-[9rem] content-start gap-2 sm:min-h-[4.25rem] sm:auto-cols-fr sm:grid-flow-col">
      {moments?.slice(0, 2).map((id, i) => {
        const m = getMoment(id);
        return (
          <Link
            key={id}
            href={`/dua?m=${id}`}
            className={`flex items-center gap-3 rounded-2xl px-4 py-3 transition-colors ${i === 0 ? "bg-white text-[#0f3a2f] hover:bg-[#f7f0df]" : "bg-white/10 text-white hover:bg-white/20"}`}
          >
            <NavIcon name="hands" className="h-7 w-7 shrink-0" />
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block text-lg font-extrabold">{m.title}</span>
              <span className={`block text-sm font-semibold ${i === 0 ? "text-[#0f3a2f]/75" : "text-white/75"}`}>{m.ids.length} duas to say now</span>
            </span>
            <NavIcon name="chevron" className="h-6 w-6 shrink-0" />
          </Link>
        );
      })}
    </div>
  );
}
