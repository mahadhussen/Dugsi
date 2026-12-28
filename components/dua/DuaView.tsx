"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import PageHeader from "../PageHeader";
import { Icon, type IconName } from "../Icon";
import DuaCard from "./DuaCard";
import DuaPlayerBar from "./DuaPlayerBar";
import { TOPIC_ICON } from "./topic-icon";
import { CHAPTERS, DUAS, TOPICS } from "@/lib/dua";
import { applyFilter, readFilter, writeFilter, type DuaFilter, type Scope } from "@/lib/dua/filter";
import { MOMENTS, getMoment, type MomentId } from "@/lib/dua/moments";
import { duaNow } from "@/lib/dua/now";
import { searchMoments } from "@/lib/dua/search";
import { countKey, useDuaCounts } from "@/lib/dua/counts";
import { chapterName, momentName, topicName } from "@/lib/dua/names";
import { quoted, useT } from "@/lib/i18n";
import { getDuaPlayer, playDuas, stopDua, useDuaPlayer } from "@/lib/dua/player";
import { formatTime } from "@/lib/prayer-times";
import { updateSettings, useSettings } from "@/lib/settings";
import { useAuth } from "@/lib/supabase/AuthProvider";
import { useNow } from "@/lib/use-now";

/** When each moment is said, in Swedish. */
const WHEN_SV: Record<MomentId, string> = {
  waking: "När du har vaknat",
  "after-fajr": "Efter Fajrbönen",
  morning: "Från Fajr, helst före soluppgången",
  "after-dhuhr": "Efter Dhuhrbönen",
  "after-asr": "Efter Asrbönen",
  evening: "Från Asr, helst före solnedgången",
  "after-maghrib": "Efter Maghribbönen",
  "after-isha": "Efter Ishabönen",
  sleep: "I sängen",
};

export default function DuaView() {
  const t = useT();
  const params = useSearchParams();
  const filter = useMemo(() => readFilter(new URLSearchParams(params.toString())), [params]);
  const settings = useSettings();
  const { lang } = settings;
  // The list of everything has its own step in the address, so back closes it.
  const browsing = params.has("browse");
  // A chapter chosen in that list: where to scroll once its topic is shown.
  const [jump, setJump] = useState<number | null>(null);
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
    (next: Partial<DuaFilter>, replace = false, browse = false) => {
      const query = [writeFilter({ ...filter, ...next }), browse ? "browse=1" : ""].filter(Boolean).join("&");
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

  useEffect(() => {
    if (jump === null || browsing) return;
    if (list.some((d) => d.id === jump)) show(jump);
    setJump(null);
  }, [jump, browsing, list, show]);

  const topic = filter.scope.kind === "topic" ? TOPICS.find((x) => x.id === (filter.scope as { id: string }).id) : undefined;
  const title = browsing
    ? t("Alla duor", "All duas")
    : searching
      ? quoted(lang, filter.q.trim())
      : m
        ? momentName(m, lang)
        : waiting
          ? "Dua"
          : topic
            ? topicName(topic, lang)
            : filter.scope.kind === "saved"
              ? t("Sparade", "Saved")
              : filter.scope.kind === "one"
                ? t("En dua", "One dua")
                : t("Alla duor", "All duas");
  const count = (n: number) => (n === 1 ? t("1 dua", "1 dua") : t(`${n} duor`, `${n} duas`));
  const narrowed = filter.short || filter.quran;
  const viewKey = `${filter.scope.kind}-${"id" in filter.scope ? filter.scope.id : ""}-${moment ?? ""}-${searching}`;
  const isNow = !!live && !!moment && live.moments.includes(moment);
  const when = m ? (lang === "en" ? m.when : WHEN_SV[m.id]) : "";
  const sub = browsing
    ? t("Stunder, ämnen och kapitel", "Moments, topics and chapters")
    : waiting
      ? "Hisn al-Muslim"
      : [count(list.length), isNow && live ? t(`nu till ${formatTime(live.until)}`, `now until ${formatTime(live.until)}`) : when].filter(Boolean).join(", ");

  const openChapter = (topicId: string, n: number) => {
    setJump(DUAS.find((d) => d.ch === n)?.id ?? null);
    go({ scope: { kind: "topic", id: topicId }, q: "", short: false, quran: false });
  };
  const toggleBrowse = () => {
    go({ q: browsing ? filter.q : "" }, false, !browsing);
    window.scrollTo({ top: 0 });
  };

  return (
    <>
      <PageHeader title={<span className="block whitespace-normal">{title}</span>} sub={<span className="block whitespace-normal">{sub}</span>} />
      <main className="pb-44">
        <div className="page flex flex-col gap-3 pt-3 lg:flex-row lg:items-center">
          <SearchField value={filter.q} onChange={(q) => go({ q }, searching || q === "")} />
          <div className="flex flex-wrap gap-3">
            {!browsing && tracks.length > 0 && (
              <button onClick={() => playDuas(tracks)} className="btn-primary flex-1 lg:flex-none">
                <Icon name="play" />
                {tracks.length > 1 ? t("Lyssna på alla", "Play all") : t("Lyssna", "Listen")}
              </button>
            )}
            <button onClick={toggleBrowse} aria-expanded={browsing} className="btn-outline flex-1 lg:flex-none">
              <Icon name={browsing ? "back" : "book"} />
              {browsing ? t("Tillbaka", "Back") : t("Alla duor", "All duas")}
            </button>
          </div>
        </div>

        {browsing ? (
          <div className="page enter grid items-start gap-x-[clamp(24px,4vw,72px)] gap-y-8 pt-6 lg:grid-cols-[1fr_1.4fr]">
            <div className="min-w-0 space-y-8">
              <ul>
                <Row onClick={() => choose({ kind: "saved" })} icon="bookmark" sub={count(settings.duaSaved.length)}>
                  {t("Sparade", "Saved")}
                </Row>
                <Row onClick={() => choose({ kind: "all" })} icon="book" sub={count(DUAS.length)}>
                  {t("Alla duor", "All duas")}
                </Row>
              </ul>
              <section>
                <Heading>{t("Dagens stunder", "Moments of the day")}</Heading>
                <ul>
                  {MOMENTS.map((x) => (
                    <Row key={x.id} onClick={() => choose({ kind: "moment", id: x.id })} sub={`${count(x.ids.length)}${live?.moments.includes(x.id) ? t(", passar just nu", ", right for now") : ""}`}>
                      {momentName(x, lang)}
                    </Row>
                  ))}
                </ul>
              </section>
              <section>
                <Heading>{t("Visa", "Show")}</Heading>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Toggle on={settings.duaTranslit} onClick={() => updateSettings({ duaTranslit: !settings.duaTranslit }, userId)}>
                    {t("Uttal", "Transliteration")}
                  </Toggle>
                  <Toggle on={settings.duaTranslation} onClick={() => updateSettings({ duaTranslation: !settings.duaTranslation }, userId)}>
                    {t("Betydelse", "Translation")}
                  </Toggle>
                  <Toggle on={filter.short} onClick={() => go({ short: !filter.short }, true, true)}>
                    {t("Bara korta", "Short only")}
                  </Toggle>
                  <Toggle on={filter.quran} onClick={() => go({ quran: !filter.quran }, true, true)}>
                    {t("Ur Koranen", "From the Quran")}
                  </Toggle>
                </div>
              </section>
            </div>
            <section className="min-w-0">
              <Heading>{t("Ämnen", "Topics")}</Heading>
              <ul>
                {TOPICS.map((x) => (
                  <li key={x.id} className="border-b border-ink/10">
                    <details className="group">
                      <summary className="press flex min-h-16 cursor-pointer list-none items-center gap-4 [&::-webkit-details-marker]:hidden">
                        <Icon name={TOPIC_ICON[x.id]} className="h-[26px] w-[26px] text-emerald-bright" />
                        <span className="flex-1 text-[19px]">{topicName(x, lang)}</span>
                        <Icon name="down" className="h-6 w-6 text-ink/70 group-open:rotate-180" />
                      </summary>
                      <ul className="rows pb-3 pl-[42px]">
                        <Row onClick={() => choose({ kind: "topic", id: x.id })}>
                          <span className="text-emerald-bright">{t("Alla i ämnet", "Everything in this topic")}</span>
                        </Row>
                        {CHAPTERS.filter((c) => c.topic === x.id).map((c) => (
                          <Row key={c.n} onClick={() => openChapter(x.id, c.n)}>
                            {chapterName(c, lang)}
                          </Row>
                        ))}
                      </ul>
                    </details>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        ) : (
          <div className="page enter pt-3">
            {moved && live && (
              <button onClick={showLive} className="press mb-3 flex min-h-16 w-full items-center justify-between gap-3 rounded-2xl bg-paper-deep px-4 text-left text-ink">
                <span>{t(`Nu är det en annan stund. Visa ${momentName(getMoment(live.moments[0]), lang)}`, `The time has changed. Show ${getMoment(live.moments[0]).title}`)}</span>
                <Icon name="chevron" className="h-6 w-6" />
              </button>
            )}
            {times.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-2">
                {times.map((x) => (
                  <button key={x.id} onClick={() => choose({ kind: "moment", id: x.id })} className="btn-outline">
                    {momentName(x, lang)}
                    <Icon name="chevron" className="h-5 w-5" />
                  </button>
                ))}
              </div>
            )}
            {narrowed && (
              <div className="mb-3 flex flex-wrap items-center gap-3">
                <p className="text-ink/70">
                  {filter.short && filter.quran ? t("Du ser bara korta duor ur Koranen.", "Only short duas from the Quran are shown.") : filter.short ? t("Du ser bara korta duor.", "Only short duas are shown.") : t("Du ser bara duor ur Koranen.", "Only duas from the Quran are shown.")}
                </p>
                <button onClick={() => go({ short: false, quran: false }, true)} className="btn-quiet min-h-12">
                  {t("Visa alla", "Show all")}
                </button>
              </div>
            )}
            {moment && <SaidToday moment={moment} />}
            {lang !== "en" && list.length > 0 && <p className="text-sm text-ink/70">Betydelsen finns bara på engelska än så länge.</p>}

            <FollowSound onMove={show} />
            {list.length > 0 ? (
              <div key={viewKey} className="grid grid-cols-1 gap-x-[clamp(32px,4vw,80px)] min-[1900px]:grid-cols-2">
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
                <div className="py-10 text-center">
                  <p className="font-serif text-[1.65rem] leading-tight text-ink">
                    {searching ? t("Ingen dua passar det", "No dua matches that") : filter.scope.kind === "saved" && !narrowed ? t("Inget sparat än", "Nothing saved yet") : t("Inga duor här med det valet", "None of these fit the filter")}
                  </p>
                  <p className="mt-2 text-ink/70">
                    {searching
                      ? t("Prova ett ord, till exempel resa, sömn eller mat. Arabiska går också bra.", "Try one word, such as travel, sleep or food. Arabic and Swedish work too.")
                      : filter.scope.kind === "saved" && !narrowed
                        ? t("Tryck på Spara vid en dua så hittar du den här.", "Press Save on any dua to keep it here.")
                        : t("Tryck på Visa alla för att se alla.", "Press Show all to see them all.")}
                  </p>
                  {searching && (
                    <button onClick={() => go({ q: "", short: false, quran: false })} className="btn-outline mt-5">
                      {t("Rensa sökningen", "Clear the search")}
                    </button>
                  )}
                </div>
              )
            )}
            {filter.scope.kind === "one" && !searching && (
              <button onClick={() => choose({ kind: "all" })} className="btn-quiet mt-5">
                {t(`Se alla ${DUAS.length}`, `See all ${DUAS.length}`)}
              </button>
            )}
          </div>
        )}
      </main>
      {/* From the list of everything the cards are not there yet: go back first. */}
      <DuaPlayerBar
        onShow={(id) => {
          if (!browsing) return show(id);
          setJump(id);
          go({});
        }}
      />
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
  const t = useT();
  const counts = useDuaCounts();
  const m = getMoment(moment);
  const say = DUAS.filter((d) => m.ids.includes(d.id) && d.kind === "say");
  const done = say.filter((d) => (counts[countKey(moment, d.id)] ?? 0) >= (m.reps?.[d.id] ?? d.rep)).length;
  if (done === 0) return null;
  return (
    <div className="mb-3">
      <p className="text-base text-emerald-bright">{done === say.length ? t("Du har läst alla i dag", "All said today") : t(`${done} av ${say.length} lästa i dag`, `${done} of ${say.length} said today`)}</p>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink/10">
        <div className="h-full origin-left rounded-full bg-emerald-bright transition-transform duration-[280ms] motion-reduce:transition-none" style={{ transform: `scaleX(${done / say.length})` }} />
      </div>
    </div>
  );
}

function Heading({ children }: { children: React.ReactNode }) {
  return <h2 className="font-serif text-[1.65rem] leading-tight text-ink lg:text-[2rem]">{children}</h2>;
}

function Row({ icon, sub, onClick, children }: { icon?: IconName; sub?: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <li className="border-b border-ink/10">
      <button onClick={onClick} className="press flex h-full min-h-16 w-full items-center gap-4 py-2 text-left">
        {icon && <Icon name={icon} className="h-[26px] w-[26px] text-emerald-bright" />}
        <span className="min-w-0 flex-1 text-[19px] leading-snug">
          {children}
          {sub && <span className="block text-sm text-ink/70">{sub}</span>}
        </span>
        <Icon name="chevron" className="h-6 w-6 text-ink/70" />
      </button>
    </li>
  );
}

function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} aria-pressed={on} className="choice gap-2">
      {on && <Icon name="check" className="h-5 w-5" />}
      {children}
    </button>
  );
}

function SearchField({ value, onChange }: { value: string; onChange: (q: string) => void }) {
  const t = useT();
  return (
    <div className="relative min-w-0 lg:flex-1">
      <Icon name="search" className="pointer-events-none absolute left-4 top-[17px] h-6 w-6 text-ink/70" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={t("Sök dua", "Search duas")}
        aria-label={t("Sök dua på svenska, engelska, arabiska eller med uttal", "Search the duas in English, Swedish, Arabic or transliteration")}
        autoComplete="off"
        className="h-[58px] w-full rounded-2xl border border-ink/20 bg-surface pl-12 pr-4 text-lg text-ink placeholder:text-ink/70 focus:border-emerald focus:outline-none"
      />
    </div>
  );
}
