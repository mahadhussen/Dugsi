"use client";

import { useEffect, useState } from "react";
import { ThreeColours } from "./ColourNotes";
import Legend from "./Legend";
import { isHandheld, triedOnPhone } from "@/lib/crashGuard";
import { useT } from "@/lib/i18n";
import { TAJWEED_MODEL } from "@/lib/listen/tajweed-model";
import { TRANSLATIONS, translationOf } from "@/lib/quran/translations";
import { updateSettings, useSettings } from "@/lib/settings";
import { useAuth } from "@/lib/supabase/AuthProvider";

// The rows settings are made of, and the groups that both the sheet on the
// reading page and the settings page show, so they can never differ.

function useSet() {
  const userId = useAuth().user?.id ?? null;
  return (patch: Parameters<typeof updateSettings>[0]) => updateSettings(patch, userId);
}

export function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="pb-3 pt-5">
      <h2 className="pb-1 font-serif text-2xl text-ink">{title}</h2>
      <div className="divide-y divide-ink/10">{children}</div>
    </section>
  );
}

export function Row({ children }: { children: React.ReactNode }) {
  return <div className="py-3.5">{children}</div>;
}

/** One of a few answers, only one of them on. */
export function Choices<V extends string | number>({ legend, hint, value, options, onChange }: { legend: string; hint?: React.ReactNode; value: V; options: { id: V; label: string; lang?: string }[]; onChange: (v: V) => void }) {
  return (
    <Row>
      <fieldset className="min-w-0">
        <legend className="text-lg text-ink">{legend}</legend>
        {hint && <div className="mt-0.5 text-sm text-ink/70">{hint}</div>}
        <div className="mt-2.5 grid auto-cols-fr grid-flow-col gap-2">
          {options.map((o) => (
            <button key={o.id} type="button" role="radio" aria-checked={o.id === value} lang={o.lang} onClick={() => onChange(o.id)} className="choice">
              {o.label}
            </button>
          ))}
        </div>
      </fieldset>
    </Row>
  );
}

export function Switch({ label, hint, on, disabled, onChange }: { label: string; hint?: string; on: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} disabled={disabled} onClick={() => onChange(!on)} className="flex min-h-[64px] w-full items-center justify-between gap-4 py-3 text-left disabled:opacity-60">
      <span className="min-w-0">
        <span className="block text-lg leading-snug text-ink">{label}</span>
        {hint && <span className="block text-sm text-ink/70">{hint}</span>}
      </span>
      <span aria-hidden className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${on ? "bg-emerald" : "bg-ink/40"}`}>
        <span className={`absolute left-1 top-1 h-6 w-6 rounded-full bg-white transition-transform duration-200 ${on ? "translate-x-6" : ""}`} />
      </span>
    </button>
  );
}

/** What is on the page of the Quran. */
export function PageSettings() {
  const t = useT();
  const s = useSettings();
  const set = useSet();
  return (
    <Group title={t("På sidan", "On the page")}>
      <Choices
        legend={t("Textstorlek", "Text size")}
        value={s.largeText ? 1 : 0}
        options={[
          { id: 0, label: t("Hela sidan", "Whole page") },
          { id: 1, label: t("Större text", "Larger text") },
        ]}
        onChange={(v) => set({ largeText: v === 1 })}
      />
      <Switch label={t("Betydelse", "Meaning")} hint={t("Vad varje vers betyder", "What each verse means")} on={s.showTranslation} onChange={(v) => set({ showTranslation: v })} />
      <Choices
        legend={t("Betydelsens språk", "Language of the meaning")}
        hint={translationOf(s.translationLang).by}
        value={s.translationLang}
        options={TRANSLATIONS.map((x) => ({ id: x.id, label: x.label, lang: x.id }))}
        onChange={(id) => set({ translationLang: id, showTranslation: true })}
      />
      <Switch label={t("Uttal", "Pronunciation")} hint={t("Orden med våra bokstäver", "The words in Latin letters")} on={s.showTranslit} onChange={(v) => set({ showTranslit: v })} />
      <Choices
        legend={t("Färger i texten", "Colours in the text")}
        hint={t("Färgen visar hur ordet läses. Den syns när du lyssnar, inte när du läser själv.", "The colour shows how the word is read. It is seen while you listen, not while you recite.")}
        value={!s.showTajweed ? "none" : s.tajweedAll ? "all" : "three"}
        options={[
          { id: "three", label: t("Tre färger", "Three colours") },
          { id: "all", label: t("Alla regler", "Every rule") },
          { id: "none", label: t("Inga", "None") },
        ]}
        onChange={(v) => set({ showTajweed: v !== "none", tajweedAll: v === "all" })}
      />
      {s.showTajweed && (
        <Row>
          {s.tajweedAll ? <Legend /> : <ThreeColours />}
        </Row>
      )}
    </Group>
  );
}

/** How Dugsi listens when the reader recites. */
export function ReciteSettings() {
  const t = useT();
  const s = useSettings();
  const set = useSet();
  // On a phone the tajweed ear is only there for who is trying it.
  const [ear, setEar] = useState(false);
  useEffect(() => setEar(!isHandheld() || triedOnPhone("tajweed")), []);
  return (
    <Group title={t("När du läser själv", "When you recite")}>
      <Switch
        label={t("Visa fel medan jag läser", "Show mistakes as I go")}
        hint={t("Överhoppade ord blir grå och fel ord gula", "Skipped words turn grey and wrong words gold")}
        on={s.liveMistakes}
        onChange={(v) => set({ liveMistakes: v })}
      />
      <Switch label={t("Stanna av sig själv", "Stop by itself")} hint={t("Efter 6 sekunders tystnad", "After 6 seconds of silence")} on={s.autoStop} onChange={(v) => set({ autoStop: v })} />
      <Switch
        label={t("Lyssna med Koranmodellen", "Listen with the Quran model")}
        hint={t(
          "Tarteels modell lyssnar här på enheten (ungefär 67 MB, hämtas en gång). Av: webbläsarens taltjänst lyssnar i stället",
          "Tarteel's model listens on this device (about 67 MB, downloaded once). Off: your browser's speech service listens instead",
        )}
        on={s.quranModel}
        onChange={(v) => set({ quranModel: v })}
      />
      {ear && (
        <Switch
          label={t("Lyssna efter tajwid", "Listen for tajweed")}
          disabled={!s.quranModel}
          hint={
            !s.quranModel
              ? t("Behöver Koranmodellen här ovanför, som är av", "Needs the Quran model above, which is off")
              : t(
                  `När du har läst klart lyssnar en liten modell till (ungefär ${TAJWEED_MODEL.approxMb} MB, på enheten) efter madd, qalqalah, ikhfa med mera. Den ändrar aldrig resultatet`,
                  `After you recite, a second small model (about ${TAJWEED_MODEL.approxMb} MB, on this device) listens for madd, qalqalah, ikhfa and more. It never changes your score`,
                )
          }
          on={s.quranModel && s.checkTajweed}
          onChange={(v) => set({ checkTajweed: v })}
        />
      )}
      {ear && s.quranModel && s.checkTajweed && (
        <Choices
          legend="Madd munfaṣil"
          hint={
            <>
              {t("En lång vokal före hamza i nästa ord, som i ", "A long vowel before a hamza in the next word, as in ")}
              <span className="ayah whitespace-nowrap text-xl leading-none text-ink" dir="rtl" lang="ar">
                بِمَآ أُنزِلَ
              </span>
              {t(". Båda längderna är kända läsningar. Välj den du har lärt dig.", ". Both lengths are known readings: choose the one you were taught.")}
            </>
          }
          value={s.munfasil}
          options={[
            { id: 2 as const, label: t("2 takter", "2 counts") },
            { id: 4 as const, label: t("4 till 5 takter", "4 to 5 counts") },
          ]}
          onChange={(v) => set({ munfasil: v })}
        />
      )}
    </Group>
  );
}

/** The app itself: its language, light or dark. */
export function AppSettings() {
  const t = useT();
  const s = useSettings();
  const set = useSet();
  return (
    <Group title={t("Appen", "The app")}>
      <Choices
        legend={t("Språk", "Language")}
        value={s.lang}
        options={[
          { id: "sv", label: "Svenska", lang: "sv" },
          { id: "en", label: "English", lang: "en" },
        ]}
        onChange={(lang) => {
          set({ lang });
          document.documentElement.lang = lang;
        }}
      />
      <Choices
        legend={t("Utseende", "Appearance")}
        value={s.theme}
        options={[
          { id: "light", label: t("Ljust", "Light") },
          { id: "dark", label: t("Mörkt", "Dark") },
        ]}
        onChange={(theme) => set({ theme })}
      />
    </Group>
  );
}
