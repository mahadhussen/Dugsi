"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import PageHeader from "../PageHeader";
import { NavIcon, type IconName } from "../BottomNav";
import DuaCard from "./DuaCard";
import DuaPlayerBar from "./DuaPlayerBar";
import { TOPIC_ICON } from "./topic-icon";
import { DUAS, TOPICS } from "@/lib/dua";
import { applyFilter, readFilter, writeFilter, type DuaFilter, type Scope } from "@/lib/dua/filter";
import { MOMENTS, getMoment, type MomentId } from "@/lib/dua/moments";
import { duaNow } from "@/lib/dua/now";
import { searchMoments } from "@/lib/dua/search";
import { countKey, useDuaCounts } from "@/lib/dua/counts";
import { getDuaPlayer, playDuas, stopDua, useDuaPlayer } from "@/lib/dua/player";
import { formatTime } from "@/lib/prayer-times";
import { updateSettings, useSettings } from "@/lib/settings";
import { useAuth } from "@/lib/supabase/AuthProvider";
import { useNow } from "@/lib/use-now";

export default function DuaView() {
  const params = useSearchParams();
  const filter = useMemo(() => readFilter(new URLSearchParams(params.toString())), [params]);
  const settings = useSettings();
  const { user } = useAuth();
  const userId = user?.id ?? null;

  // The clock decides what "right now" is once, when the page opens. If the
  // time of day changes while someone is reading, the page offers the new
  // moment instead of swapping the text under their eyes.
  const clock = useNow(20_000);
  const live = useMemo(() => (clock ? duaNow(clock) : null), [clock]);
  const [current, setCurrent] = useState<MomentId | null>(null);
  useEffect(() => {
    if (live && !current) setCurrent(live.moments[0]);
  }, [live, current]);
  const go = useCallback(
    (next: Partial<DuaFilter>, replace = false) => {
      const query = writeFilter({ ...filter, ...next });
      const url = `${window.location.pathname}${query ? `?${query}` : ""}`;
      window.history[replace ? "replaceState" : "pushState"](null, "", url);
    },
    [filter],
  );
  const choose = (scope: Scope) => {
    go({ scope, q: "" });
    window.scrollTo({ top: 0 });
  };

  // Leaving the page stops the sound: its controls live here.
  useEffect(() => stopDua, []);

  const searching = filter.q.trim() !== "";
  const moment: MomentId | null = searching ? null : filter.scope.kind === "moment" ? filter.scope.id : filter.scope.kind === "now" ? current : null;
  const m = moment ? getMoment(moment) : null;
  // Offer the new time only to someone who was shown the old one as "now", from
  // this page or from the front page; not to someone who chose it freely.
  const [wasNow, setWasNow] = useState<MomentId | null>(null);
  useEffect(() => {
    if (live && moment && live.moments.includes(moment)) setWasNow(moment);
  }, [live, moment]);
  const moved = !!live && !!moment && !live.moments.includes(moment) && (filter.scope.kind === "now" || wasNow === moment);
  const showLive = () => {
    if (!live) return;
    setCurrent(live.moments[0]);
    if (filter.scope.kind !== "now") choose({ kind: "now" });
  };
  const times = useMemo(() => (searching ? searchMoments(filter.q) : []), [searching, filter.q]);
  const waiting = filter.scope.kind === "now" && !searching && !current;
  const list = useMemo(
    () => (waiting ? [] : applyFilter(filter, current ?? "morning", settings.duaSaved)),
    [filter, current, waiting, settings.duaSaved],
  );
  const tracks = useMemo(
    () => list.filter((d) => d.kind === "say").map((d) => ({ id: d.id, evening: !!m?.evening && !!d.evening })),
    [list, m],
  );

  const toggleSaved = (id: number) => {
    const has = settings.duaSaved.includes(id);
    updateSettings({ duaSaved: has ? settings.duaSaved.filter((x) => x !== id) : [...settings.duaSaved, id] }, userId);
  };
  const show = useCallback((id: number) => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById(`dua-${id}`)?.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
  }, []);

  const title = searching
    ? `“${filter.q.trim()}”`
    : m
      ? m.title
      : filter.scope.kind === "topic"
        ? TOPICS.find((t) => t.id === (filter.scope as { id: string }).id)!.title
        : filter.scope.kind === "saved"
          ? "Saved"
          : filter.scope.kind === "one"
            ? "One dua"
            : "All duas";
  const narrowed = filter.short || filter.quran;
  const viewKey = `${filter.scope.kind}-${"id" in filter.scope ? filter.scope.id : ""}-${moment ?? ""}-${searching}`;

  return (
    <>
      <PageHeader title="Dua" sub="Hisn al-Muslim" right={<SearchField value={filter.q} onChange={(q) => go({ q }, searching || q === "")} />} />
      <div className="page pb-40 pt-4 xl:grid xl:grid-cols-[17rem_minmax(0,1fr)] xl:gap-[var(--gutter)]">
        <nav aria-label="Choose duas" className="space-y-2 xl:sticky xl:top-[5.25rem] xl:max-h-[calc(100vh-6rem)] xl:space-y-6 xl:self-start xl:overflow-y-auto xl:pb-6 xl:pr-1">
          <Picker title="Time of day">
            {MOMENTS.map((x) => (
              <Choice key={x.id} on={moment === x.id} now={live?.moments.includes(x.id)} onClick={() => choose({ kind: "moment", id: x.id })}>
                {x.title}
              </Choice>
            ))}
          </Picker>
          <Picker title="Topic">
            <Choice icon="bookmark" on={!searching && filter.scope.kind === "saved"} onClick={() => choose({ kind: "saved" })}>
              Saved
            </Choice>
            <Choice icon="book" on={!searching && filter.scope.kind === "all"} onClick={() => choose({ kind: "all" })}>
              All
            </Choice>
            {TOPICS.map((t) => (
              <Choice key={t.id} icon={TOPIC_ICON[t.id]} on={!searching && filter.scope.kind === "topic" && filter.scope.id === t.id} onClick={() => choose({ kind: "topic", id: t.id })}>
                {t.title}
              </Choice>
            ))}
          </Picker>
        </nav>

        <main className="min-w-0 pt-4 xl:pt-0">
          {moved && live && (
            <button onClick={showLive} className="mb-4 flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl bg-gold/20 px-4 text-left font-bold text-ink">
              The time has changed. Show {getMoment(live.moments[0]).title}
              <NavIcon name="chevron" className="h-6 w-6 shrink-0" />
            </button>
          )}

          <div className="flex items-center justify-between gap-3">
            <h2 className="min-w-0 text-[1.65rem] font-extrabold leading-tight tracking-tight text-ink sm:text-3xl" aria-live="polite">
              {waiting ? "\u00a0" : title}
            </h2>
            {tracks.length > 0 && (
              <button onClick={() => playDuas(tracks)} className="btn-primary shrink-0 px-4">
                <NavIcon name="play" className="h-7 w-7" />
                {tracks.length > 1 ? "Play all" : "Play"}
              </button>
            )}
          </div>
          <p className="mt-1 font-semibold text-ink/70">
            {waiting ? "\u00a0" : `${list.length === 1 ? "1 dua" : `${list.length} duas`}${m ? `. ${m.when}.` : ""}`}
            {live && moment && live.moments.includes(moment) && ` Now, until ${formatTime(live.until)}.`}
          </p>
          {times.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {times.map((x) => (
                <button key={x.id} onClick={() => choose({ kind: "moment", id: x.id })} className="flex h-12 items-center gap-2 rounded-2xl bg-emerald px-4 text-base font-bold text-white">
                  {x.title}
                  <NavIcon name="chevron" className="h-5 w-5" />
                </button>
              ))}
            </div>
          )}
          {moment && <SaidToday moment={moment} />}

          <div role="group" aria-label="Show" className="mt-3 flex flex-wrap gap-2 py-1">
            <Toggle on={settings.duaTranslit} onClick={() => updateSettings({ duaTranslit: !settings.duaTranslit }, userId)}>
              Transliteration
            </Toggle>
            <Toggle on={settings.duaTranslation} onClick={() => updateSettings({ duaTranslation: !settings.duaTranslation }, userId)}>
              Translation
            </Toggle>
            <span className="mx-1 hidden w-0.5 shrink-0 self-stretch sm:block rounded bg-ink/10" aria-hidden />
            <Toggle on={filter.short} onClick={() => go({ short: !filter.short }, true)}>
              Short only
            </Toggle>
            <Toggle on={filter.quran} onClick={() => go({ quran: !filter.quran }, true)}>
              From the Quran
            </Toggle>
          </div>

          <FollowSound onMove={show} />
          {list.length > 0 ? (
            <div key={viewKey} className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2 min-[1700px]:grid-cols-3">
              {list.map((d) => (
                <DuaCard
                  key={d.id}
                  dua={d}
                  evening={m?.evening}
                  rep={m?.reps?.[d.id]}
                  moment={moment ?? undefined}
                  startOpen={list.length <= 45 && !(searching && list.length > 6)}
                  translit={settings.duaTranslit}
                  translation={settings.duaTranslation}
                  saved={settings.duaSaved.includes(d.id)}
                  onSave={() => toggleSaved(d.id)}
                />
              ))}
            </div>
          ) : (
            !waiting && (
              <div className="card mt-5 px-6 py-10 text-center">
                <p className="text-xl font-extrabold text-ink">{searching ? "No dua matches that" : filter.scope.kind === "saved" && !narrowed ? "Nothing saved yet" : "None of these fit the filter"}</p>
                <p className="mt-1 font-semibold text-ink/70">
                  {searching
                    ? "Try one word, such as travel, sleep or food. Arabic and Swedish work too."
                    : filter.scope.kind === "saved" && !narrowed
                      ? "Press the bookmark on any dua to keep it here."
                      : "Turn off Short only or From the Quran to see them all."}
                </p>
                {(searching || narrowed) && (
                  <button onClick={() => go({ q: "", short: false, quran: false })} className="btn-outline mt-5">
                    Clear
                  </button>
                )}
              </div>
            )
          )}
          {filter.scope.kind === "one" && !searching && (
            <button onClick={() => choose({ kind: "all" })} className="btn-quiet mt-5">
              See all {DUAS.length}
            </button>
          )}
        </main>
      </div>
      <DuaPlayerBar onShow={show} />
    </>
  );
}

/** When a list plays by itself, keep the dua being read in view. */
function FollowSound({ onMove }: { onMove: (id: number) => void }) {
  const { track, of } = useDuaPlayer();
  const id = track?.id ?? null;
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (id !== null && of > 1 && last.current !== id && getDuaPlayer().playing) onMove(id);
    last.current = id;
  }, [id, of, onMove]);
  return null;
}

function SaidToday({ moment }: { moment: MomentId }) {
  const counts = useDuaCounts();
  const m = getMoment(moment);
  const say = DUAS.filter((d) => m.ids.includes(d.id) && d.kind === "say");
  const done = say.filter((d) => (counts[countKey(moment, d.id)] ?? 0) >= (m.reps?.[d.id] ?? d.rep)).length;
  if (done === 0) return null;
  return (
    <div className="mt-3">
      <p className="text-sm font-bold text-emerald-bright">{done === say.length ? "All said today" : `${done} of ${say.length} said today`}</p>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-ink/10">
        <div className="h-full origin-left rounded-full bg-emerald-bright transition-transform duration-500 motion-reduce:transition-none" style={{ transform: `scaleX(${done / say.length})` }} />
      </div>
    </div>
  );
}

function Picker({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="sr-only text-base font-extrabold text-ink xl:not-sr-only xl:mb-2 xl:block xl:pl-3">{title}</h2>
      <div className="no-scrollbar -mx-[var(--gutter)] flex gap-2 overflow-x-auto px-[var(--gutter)] pb-1 xl:mx-0 xl:flex-col xl:gap-0.5 xl:overflow-visible xl:px-0">{children}</div>
    </section>
  );
}

function Choice({ on, now, icon, onClick, children }: { on: boolean; now?: boolean; icon?: IconName; onClick: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLButtonElement>(null);
  // On a phone the row scrolls sideways: what fits right now stands first, and
  // the chosen one is brought into view.
  useEffect(() => {
    const el = ref.current;
    const row = el?.parentElement;
    if (!on || !el || !row || row.scrollWidth <= row.clientWidth) return;
    row.scrollTo({ left: el.offsetLeft - row.offsetLeft - 24 });
  }, [on, now]);
  return (
    <button
      ref={ref}
      onClick={onClick}
      aria-pressed={on}
      className={`${now ? (on ? "-order-2 xl:order-none" : "-order-1 xl:order-none") : ""} flex h-12 shrink-0 items-center gap-2 whitespace-nowrap rounded-2xl px-4 text-base font-bold transition-colors xl:w-full xl:px-3 xl:text-left ${
        on ? "bg-emerald text-white" : "bg-surface text-ink ring-2 ring-inset ring-ink/10 hover:ring-emerald/50 xl:bg-transparent xl:ring-0 xl:hover:bg-ink/5"
      }`}
    >
      {icon && <NavIcon name={icon} className={`h-5 w-5 shrink-0 ${on ? "" : "text-emerald-bright"}`} />}
      <span className="xl:flex-1">{children}</span>
      {now && <span className={`rounded-full px-2 py-0.5 text-xs font-extrabold ${on ? "bg-black/25" : "bg-gold/30 text-ink"}`}>Now</span>}
    </button>
  );
}

function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      className={`flex h-11 shrink-0 items-center gap-1.5 rounded-full border-2 px-3.5 text-[0.95rem] font-bold transition-colors ${on ? "border-emerald-bright bg-emerald/15 text-emerald-bright" : "border-ink/15 text-ink/70 hover:border-ink/35"}`}
    >
      {on && <NavIcon name="check" className="h-4 w-4" />}
      {children}
    </button>
  );
}

function SearchField({ value, onChange }: { value: string; onChange: (q: string) => void }) {
  return (
    <div className="relative w-[min(56vw,26rem)] shrink-0">
      <NavIcon name="search" className="pointer-events-none absolute left-3 top-3 h-6 w-6 text-ink/70" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search"
        aria-label="Search the duas in English, Swedish, Arabic or transliteration"
        autoComplete="off"
        className="h-12 w-full rounded-full border-2 border-ink/15 bg-surface pl-11 pr-4 text-base font-semibold text-ink placeholder:text-ink/70 focus:border-emerald focus:outline-none"
      />
    </div>
  );
}
