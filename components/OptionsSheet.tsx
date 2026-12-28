"use client";

import { useState } from "react";
import Sheet from "./Sheet";
import { isHandheld, triedOnPhone } from "@/lib/crashGuard";
import { TAJWEED_MODEL } from "@/lib/listen/tajweed-model";
import { useSettings, updateSettings } from "@/lib/settings";
import { TRANSLATIONS, translationOf } from "@/lib/quran/translations";
import { useAuth } from "@/lib/supabase/AuthProvider";
import { useReaderPosition } from "@/lib/reader-store";
import { useBookmarks, toggleBookmark } from "@/lib/bookmarks";
import { setReading, type Range } from "@/lib/reading-store";

/** Everything optional on the Quran page, in one plain list of switches. */
export default function OptionsSheet({
  surahId,
  ayahCount,
  range,
  onClose,
}: {
  surahId: number;
  ayahCount: number;
  range: Range | null;
  onClose: () => void;
}) {
  const settings = useSettings();
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const pos = useReaderPosition();
  const bookmarks = useBookmarks();
  const marked = bookmarks.some((b) => b.surah === pos.surah && b.verse === pos.verse);
  const set = (patch: Parameters<typeof updateSettings>[0]) => updateSettings(patch, userId);

  // On a phone the tajweed ear is only there for who is trying it.
  const [ear] = useState(() => !isHandheld() || triedOnPhone("tajweed"));

  const [from, setFrom] = useState(String(range?.from ?? 1));
  const [to, setTo] = useState(String(range?.to ?? Math.min(ayahCount, 5)));
  const applyRange = () => {
    const f = Math.max(1, Math.min(ayahCount, Number(from) || 1));
    const t = Math.max(f, Math.min(ayahCount, Number(to) || f));
    setReading({ range: { from: f, to: t } });
    onClose();
  };

  return (
    <Sheet title="Options" onClose={onClose} tall={false}>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <Group title="On the page">
          <Switch label="Translation" hint="What each verse means, next to it" on={settings.showTranslation} onChange={(v) => set({ showTranslation: v })} />
          <Row>
            <fieldset>
              <legend className="text-base font-semibold text-ink">Language of the translation</legend>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {TRANSLATIONS.map((t) => (
                  <Choice key={t.id} name="translation" on={settings.translationLang === t.id} onChange={() => set({ translationLang: t.id, showTranslation: true })}>
                    <span lang={t.id}>{t.label}</span>
                  </Choice>
                ))}
              </div>
              <p className="mt-2 text-sm font-normal text-ink/70">{translationOf(settings.translationLang).by}</p>
            </fieldset>
          </Row>
          <Switch label="Latin letters" hint="How to pronounce each verse" on={settings.showTranslit} onChange={(v) => set({ showTranslit: v })} />
          <Switch label="Tajweed colours" hint="Colour the rules of recitation" on={settings.showTajweed} onChange={(v) => set({ showTajweed: v })} />
          <Row>
            <button
              onClick={() => toggleBookmark(pos.surah, pos.verse, userId)}
              className={`btn-quiet w-full ${marked ? "border-emerald text-emerald-bright" : ""}`}
            >
              {marked ? `★ Bookmarked verse ${pos.verse}` : `☆ Bookmark verse ${pos.verse}`}
            </button>
          </Row>
        </Group>

        {ayahCount > 10 && (
          <Group title="Practise only some verses">
            <Row>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-base font-semibold text-ink">From</span>
                <NumberBox value={from} onChange={setFrom} max={ayahCount} label="From verse" />
                <span className="text-base font-semibold text-ink">to</span>
                <NumberBox value={to} onChange={setTo} max={ayahCount} label="To verse" />
                <button onClick={applyRange} className="btn-primary min-h-[3rem] px-4 text-base">
                  Use these
                </button>
                {range && (
                  <button
                    onClick={() => {
                      setReading({ range: null });
                      onClose();
                    }}
                    className="btn-quiet min-h-[3rem] px-4 text-base"
                  >
                    Whole surah
                  </button>
                )}
              </div>
              <p className="mt-2 text-sm font-normal text-ink/70">
                Surah {surahId} has {ayahCount} verses. Only the chosen verses are scored.
              </p>
            </Row>
          </Group>
        )}

        <Group title="While reciting">
          <Switch label="Mark mistakes as I go" hint="Skipped words turn grey and wrong words gold while you recite" on={settings.liveMistakes} onChange={(v) => set({ liveMistakes: v })} />
          <Switch label="Stop by itself" hint="After 6 seconds of silence" on={settings.autoStop} onChange={(v) => set({ autoStop: v })} />
          <Switch label="Quran listening model" hint="Tarteel's Quran model listens on this device (about 67 MB, downloaded once). Off: your browser's speech service listens instead" on={settings.quranModel} onChange={(v) => set({ quranModel: v })} />
          {ear && (
            <Switch
              label="Check tajweed"
              disabled={!settings.quranModel}
              hint={!settings.quranModel ? "Needs the Quran listening model above, which is off" : `After you recite, a second small model (about ${TAJWEED_MODEL.approxMb} MB, on this device) listens for madd, qalqalah, ikhfa and more. Never changes your score`}
              on={settings.quranModel && settings.checkTajweed}
              onChange={(v) => set({ checkTajweed: v })}
            />
          )}
          {ear && settings.quranModel && settings.checkTajweed && (
            <Row>
              <fieldset>
                <legend className="text-base font-semibold text-ink">Madd munfaṣil</legend>
                <p className="text-sm font-normal text-ink/70">
                  A long vowel before a hamza in the next word, as in{" "}
                  <span className="ayah whitespace-nowrap text-xl leading-none text-ink" dir="rtl">بِمَآ أُنزِلَ</span>. Both lengths are known readings: choose the one you were taught.
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {([2, 4] as const).map((n) => (
                    <Choice key={n} name="munfasil" on={settings.munfasil === n} onChange={() => set({ munfasil: n })}>
                      {n === 2 ? "2 counts" : "4 to 5 counts"}
                    </Choice>
                  ))}
                </div>
              </fieldset>
            </Row>
          )}
        </Group>

        <Group title="Screen">
          <Switch label="Dark screen" hint="Easier on the eyes at night" on={settings.theme === "dark"} onChange={(v) => set({ theme: v ? "dark" : "light" })} />
        </Group>
      </div>
      <div className="border-t border-ink/10 p-3">
        <button onClick={onClose} className="btn-primary w-full">
          Done
        </button>
      </div>
    </Sheet>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-b border-ink/10 pb-1">
      <h3 className="px-4 pb-1 pt-4 text-xs font-semibold text-ink/70">{title}</h3>
      {children}
    </section>
  );
}

function Row({ children }: { children: React.ReactNode }) {
  return <div className="px-4 py-3">{children}</div>;
}

/** One of a few answers, only one of them on. */
function Choice({ name, on, onChange, children }: { name: string; on: boolean; onChange: () => void; children: React.ReactNode }) {
  return (
    <label
      className={`relative flex min-h-[3rem] cursor-pointer items-center justify-center rounded-xl border px-3 text-base font-semibold focus-within:ring-2 focus-within:ring-gold ${
        on ? "border-emerald-bright bg-paper-deep text-emerald-bright" : "border-ink/15 text-ink/70"
      }`}
    >
      <input type="radio" name={name} className="sr-only" checked={on} onChange={onChange} />
      {children}
    </label>
  );
}

function Switch({ label, hint, on, disabled, onChange }: { label: string; hint?: string; on: boolean; disabled?: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className={`flex items-center justify-between gap-4 px-4 py-3 ${disabled ? "" : "cursor-pointer"}`}>
      <span className="min-w-0">
        <span className={`block text-base font-semibold ${disabled ? "text-ink/70" : "text-ink"}`}>{label}</span>
        {hint && <span className="block text-sm font-normal text-ink/70">{hint}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        disabled={disabled}
        onClick={() => onChange(!on)}
        className={`relative h-8 w-14 shrink-0 rounded-full transition disabled:opacity-50 ${on ? "bg-emerald" : "bg-ink/20"}`}
      >
        <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? "left-7" : "left-1"}`} />
      </button>
    </label>
  );
}

function NumberBox({ value, onChange, max, label }: { value: string; onChange: (v: string) => void; max: number; label: string }) {
  return (
    <input
      type="number"
      min={1}
      max={max}
      inputMode="numeric"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      className="h-12 w-20 rounded-xl border border-ink/15 bg-surface text-center text-lg font-semibold text-ink outline-none focus:border-emerald"
    />
  );
}
