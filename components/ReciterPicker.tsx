"use client";

import { useEffect, useMemo, useState } from "react";
import {
  RECITERS,
  hasPerAyahAudio,
  reciterCountries,
  reciterQuality,
  reciterWikipediaUrl,
  type Reciter,
  type ReciterStyle,
} from "@/lib/audio-quran";
import { useT, type T } from "@/lib/i18n";
import { useReciter } from "@/lib/reciter-store";
import { noteRecentReciter, toggleFavouriteReciter, useReciterPrefs } from "@/lib/reciter-prefs";
import { hasSurahTiming } from "@/lib/listen/surah-timing";
import ReciterAvatar from "./ReciterAvatar";
import Sheet from "./Sheet";
import { Icon } from "./Icon";

type StyleFilter = "all" | ReciterStyle;

// Countries and notes are written in English in lib/audio-quran; here they are
// in Swedish. Anything new falls back to the English.
const COUNTRY_SV: Record<string, string> = {
  "Bosnia and Herzegovina": "Bosnien och Hercegovina",
  Egypt: "Egypten",
  "Saudi Arabia": "Saudiarabien",
  Syria: "Syrien",
  "United Arab Emirates": "Förenade Arabemiraten",
  Yemen: "Jemen",
};
const NOTE_SV: Record<string, string> = {
  "Bosnian qari · clear": "Bosnisk qari · tydlig",
  "Bright and melodic": "Ljus och melodisk",
  "Calm and steady": "Lugn och jämn",
  "Classic Egyptian school (archive recording)": "Klassisk egyptisk skola (arkivinspelning)",
  "Classic mujawwad master (archive recording)": "Klassisk mästare i mujawwad (arkivinspelning)",
  "Clear and steady": "Tydlig och jämn",
  "Clear and widely loved": "Tydlig och mycket omtyckt",
  "Clear, unhurried": "Tydlig, utan brådska",
  "Egyptian school · rich voice": "Egyptisk skola · fyllig röst",
  "Egyptian school": "Egyptisk skola",
  "Emotive · high quality": "Känslofull · bra ljud",
  "Former imam of the Grand Mosque": "Tidigare imam i Stora moskén",
  "Former imam of the Prophet's Mosque (archive recording)": "Tidigare imam i Profetens moské (arkivinspelning)",
  "Imam of Amr ibn al-As Mosque": "Imam i Amr ibn al-As-moskén",
  "Imam of the Grand Mosque · calm": "Imam i Stora moskén · lugn",
  "Imam of the Grand Mosque · emotive": "Imam i Stora moskén · känslofull",
  "Imam of the Grand Mosque": "Imam i Stora moskén",
  "Imam of the Prophet's Mosque · gentle": "Imam i Profetens moské · mjuk",
  "Imam of the Prophet's Mosque": "Imam i Profetens moské",
  "Iranian · measured": "Iransk · sansad",
  "Iranian · mujawwad": "Iransk · mujawwad",
  "Measured, classical tajweed": "Sansad, klassisk tajwid",
  Melodic: "Melodisk",
  "Mujawwad · high quality": "Mujawwad · bra ljud",
  "Murattal · deeply moving": "Murattal · mycket gripande",
  "Murattal · timeless voice": "Murattal · tidlös röst",
  "Powerful, moving": "Kraftfull, gripande",
  "Slow, ornamented mujawwad": "Långsam, utsmyckad mujawwad",
  "Soft and heartfelt": "Mjuk och innerlig",
  "Steady, clear articulation": "Jämnt och tydligt uttal",
  "Sudan · one file per surah": "Sudan · en fil per sura",
  "Sudanese school · distinctive": "Sudanesisk skola · egen stil",
  Syrian: "Syrisk",
  "Tajweed scholar · precise": "Kunnig i tajwid · noggrann",
  "Teaching style with repetition": "Lär ut med upprepning",
  "Teaching style — great for learning": "Lär ut, bra när du övar",
  "The legendary mujawwad recordings": "De berömda inspelningarna i mujawwad",
  "Warm and gentle": "Varm och mjuk",
  "Warm, melodic": "Varm, melodisk",
  "Yemeni · beautiful tone": "Jemenitisk · vacker klang",
  Yemeni: "Jemenitisk",
};

const countryName = (c: string, t: T) => t(COUNTRY_SV[c] ?? c, c);
const noteText = (n: string, t: T) => t(NOTE_SV[n] ?? n, n);
const styleName = (s: ReciterStyle, t: T) => (s === "murattal" ? "Murattal" : s === "mujawwad" ? "Mujawwad" : t("Lär ut", "Teaching"));

/** Choose which Sheikh (qari) to listen to. The choice is shared everywhere
 *  audio plays and remembered across visits. A browsable library with search,
 *  style and country filters, favourites and recently used. Opened by the
 *  `dugsi:open-reciters` event. */
export default function ReciterPicker() {
  const t = useT();
  const { reciter, setReciterId } = useReciter();
  const prefs = useReciterPrefs();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [style, setStyle] = useState<StyleFilter>("all");
  const [country, setCountry] = useState<string | "all">("all");
  const [onlyFav, setOnlyFav] = useState(false);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener("dugsi:open-reciters", onOpen);
    return () => window.removeEventListener("dugsi:open-reciters", onOpen);
  }, []);
  const countries = useMemo(() => reciterCountries(), []);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return RECITERS.filter((r) => {
      if (style !== "all" && r.style !== style) return false;
      if (country !== "all" && r.country !== country) return false;
      if (onlyFav && !prefs.favourites.includes(r.id)) return false;
      if (!q) return true;
      return (
        [r.name, r.country, r.note, countryName(r.country, t), r.note && noteText(r.note, t)].some((x) => x?.toLowerCase().includes(q)) ||
        r.arabicName.includes(query.trim())
      );
    });
  }, [query, style, country, onlyFav, prefs.favourites, t]);

  const filtering = query.trim() !== "" || style !== "all" || country !== "all" || onlyFav;
  const recent = prefs.recent.map((id) => RECITERS.find((r) => r.id === id)).filter((r): r is Reciter => !!r);
  const popular = filtered.filter((r) => r.popular);
  const rest = filtered.filter((r) => !r.popular);

  const close = () => {
    setOpen(false);
    setQuery("");
  };
  const pick = (id: string) => {
    setReciterId(id);
    noteRecentReciter(id);
    close();
  };

  const rows = (list: Reciter[]) =>
    list.map((r) => <Row key={r.id} r={r} current={r.id === reciter.id} fav={prefs.favourites.includes(r.id)} onPick={pick} />);
  const select = "h-12 min-w-0 flex-1 rounded-xl border border-ink/20 bg-surface px-3 text-base text-ink";

  return (
    <>
      {open && (
        <Sheet title={t("Välj röst", "Choose a voice")} onClose={close} wide>
          <div className="space-y-2 border-b border-ink/10 px-4 py-3">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("Sök namn eller land", "Search name or country")}
              aria-label={t("Sök röst", "Search voices")}
              className="h-14 w-full rounded-xl border border-ink/20 bg-surface px-4 text-[19px] text-ink placeholder:text-ink/70 focus:border-emerald-bright"
            />
            <div className="flex flex-wrap gap-2">
              <button onClick={() => setOnlyFav((v) => !v)} aria-pressed={onlyFav} className="choice min-h-12 gap-2 px-3">
                <Icon name="star" className={`h-5 w-5 ${onlyFav ? "fill-current" : ""}`} />
                {t("Favoriter", "Favourites")}
                {prefs.favourites.length ? ` (${prefs.favourites.length})` : ""}
              </button>
              <select value={style} onChange={(e) => setStyle(e.target.value as StyleFilter)} aria-label={t("Stil", "Style")} className={select}>
                <option value="all">{t("Stil", "Style")}</option>
                {(["murattal", "mujawwad", "teaching"] as const).map((s) => (
                  <option key={s} value={s}>
                    {styleName(s, t)}
                  </option>
                ))}
              </select>
              <select value={country} onChange={(e) => setCountry(e.target.value)} aria-label={t("Land", "Country")} className={select}>
                <option value="all">{t("Land", "Country")}</option>
                {countries.map((c) => (
                  <option key={c} value={c}>
                    {countryName(c, t)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {!filtering && recent.length > 0 && <Section title={t("Senast valda", "Recently used")}>{rows(recent)}</Section>}
            {popular.length > 0 && <Section title={filtering ? t("Träffar", "Matches") : t("Omtyckta", "Popular")}>{rows(popular)}</Section>}
            {rest.length > 0 && (
              <Section title={filtering ? (popular.length ? t("Fler träffar", "More matches") : t("Träffar", "Matches")) : t("Alla röster", "All voices")}>{rows(rest)}</Section>
            )}
            {filtered.length === 0 && (
              <div className="px-4 py-8 text-center text-ink/70">
                <p>{t("Ingen röst passar. Sök på något annat eller visa alla.", "No voice matches. Search for something else or show all.")}</p>
                {filtering && (
                  <button
                    onClick={() => {
                      setQuery("");
                      setStyle("all");
                      setCountry("all");
                      setOnlyFav(false);
                    }}
                    className="btn-outline mt-3"
                  >
                    {t("Visa alla", "Show all")}
                  </button>
                )}
              </div>
            )}
            <p className="px-4 py-4 text-sm text-ink/70">
              {t(
                `${RECITERS.length} röster, alla Hafs ʿan ʿĀṣim. Ljudet kommer från everyayah.com, och från mp3quran.net för de röster som bara har spelats in som hela suror. De spelas en sura i taget utan att orden markeras, och trycker du på en enda vers läses den med standardrösten. Bilderna kommer från Wikipedia när det finns. Spelar en röst inte, välj en annan.`,
                `${RECITERS.length} reciters, all Hafs ʿan ʿĀṣim, streamed from everyayah.com, and from mp3quran.net for the Sheikhs who were only ever recorded as whole surahs. Those play a surah at a time, without word highlighting, and a single tapped verse is read in the default voice. Portraits come from Wikipedia where available. If a Sheikh will not play, pick another.`,
              )}
            </p>
          </div>
        </Sheet>
      )}
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="sticky top-0 z-10 bg-surface px-4 pb-1 pt-3 text-base font-semibold text-ink/70">{title}</h3>
      <ul className="rows px-4">{children}</ul>
    </section>
  );
}

function Row({ r, current, fav, onPick }: { r: Reciter; current: boolean; fav: boolean; onPick: (id: string) => void }) {
  const t = useT();
  const wiki = reciterWikipediaUrl(r);
  // Only what decides the choice: a manner of reading, and what cannot be done.
  const facts = [
    r.style === "murattal" ? null : styleName(r.style, t),
    countryName(r.country, t),
    hasPerAyahAudio(r) || hasSurahTiming(r.id) ? null : t("bara hela suror", "whole surahs only"),
    reciterQuality(r) === "archive" ? t("äldre inspelning", "old recording") : null,
  ];
  return (
    <li className={`flex min-h-16 items-center gap-3 border-b border-ink/10 py-2 ${current ? "bg-paper-deep" : ""}`}>
      {wiki ? (
        <a
          href={wiki}
          target="_blank"
          rel="noopener noreferrer"
          title={t("Om rösten och bilden (Wikipedia)", "About the reciter and the picture (Wikipedia)")}
          aria-label={t(`Om ${r.name} på Wikipedia`, `About ${r.name} on Wikipedia`)}
          className="press ml-1 shrink-0 rounded-full"
        >
          <ReciterAvatar reciter={r} size={56} />
        </a>
      ) : (
        <ReciterAvatar reciter={r} size={56} className="ml-1" />
      )}
      <button onClick={() => onPick(r.id)} aria-current={current ? "true" : undefined} className="press min-h-16 min-w-0 flex-1 text-left">
        <span className="flex items-center gap-2">
          <span className="text-[19px] font-semibold leading-tight text-ink">{r.name}</span>
          {current && (
            <>
              <Icon name="check" className="h-6 w-6 text-emerald-bright" />
              <span className="sr-only">{t("Vald", "Chosen")}</span>
            </>
          )}
        </span>
        {r.note && <span className="block text-sm text-ink/70">{noteText(r.note, t).replaceAll(" · ", ", ")}</span>}
        <span className="block text-sm text-ink/70">{facts.filter(Boolean).join(", ")}</span>
      </button>
      <span className="ayah hidden shrink-0 text-xl text-emerald-bright sm:block" lang="ar" dir="rtl">
        {r.arabicName}
      </span>
      <button
        onClick={() => toggleFavouriteReciter(r.id)}
        aria-pressed={fav}
        aria-label={fav ? t("Ta bort från favoriter", "Remove from favourites") : t("Lägg till i favoriter", "Add to favourites")}
        className={`icon-btn ${fav ? "text-emerald-bright" : "text-ink/70"}`}
      >
        <Icon name="star" className={`h-[26px] w-[26px] ${fav ? "fill-current" : ""}`} />
      </button>
    </li>
  );
}
