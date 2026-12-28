"use client";

import { useMemo, useState } from "react";
import { useT } from "@/lib/i18n";
import type { RuleId, Word } from "@/lib/quran/types";
import { useSettings } from "@/lib/settings";
import { FAMILIES, RULES, coloursIn, familiesIn, notesIn, type Coloured } from "@/lib/tajweed/rules";

const Examples = ({ words, most }: { words: Coloured[]; most?: number }) => (
  <p dir="rtl" lang="ar" className="flex flex-wrap gap-x-5 font-quran text-[1.7rem] leading-[1.9]">
    {words.slice(0, most).map((w) => (
      <span key={w.text} className={w.color ?? undefined}>
        {w.text}
      </span>
    ))}
  </p>
);

/** The three colours, and in one line each what the voice does. */
export function ThreeColours({ only }: { only?: string[] }) {
  const { lang } = useSettings();
  return (
    <ul>
      {FAMILIES.filter((f) => !only || only.includes(f.id)).map((f) => (
        <li key={f.id} className="flex items-baseline gap-3 !border-0 py-1.5">
          <span aria-hidden className="h-3.5 w-3.5 shrink-0 translate-y-0.5 rounded-full" style={{ backgroundColor: f.swatch }} />
          <span className="text-base leading-snug text-ink">
            <b className="font-semibold" style={{ color: f.swatch }}>
              {f[lang].label}.
            </b>{" "}
            {f[lang].description}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * What the colours of these words mean. With three colours they are simply
 * told; with one for each rule, each is a button that opens its note. `deep`
 * (one verse) also names every rule of every coloured word.
 */
export default function ColourNotes({ words, title, deep = false }: { words: Word[]; title: string; deep?: boolean }) {
  const t = useT();
  const { lang, tajweedAll } = useSettings();
  const seen = useMemo(() => (tajweedAll || deep ? [] : familiesIn(words)), [words, tajweedAll, deep]);
  const notes = useMemo(() => (tajweedAll || !deep ? [] : notesIn(words)), [words, tajweedAll, deep]);
  const rules = useMemo(() => (tajweedAll ? coloursIn(words, deep) : []), [words, tajweedAll, deep]);
  const [picked, setPicked] = useState<RuleId | null>(null);
  const open = rules.find((r) => r.id === picked);
  if (seen.length + notes.length + rules.length === 0) return null;
  const text = (id: RuleId) => (lang === "en" ? RULES[id] : RULES[id].sv);
  return (
    <section aria-label={title} className={`colour-notes ${tajweedAll || deep ? "" : "colour-notes-few"}`}>
      <h2 className="font-serif text-2xl text-ink">{title}</h2>
      {seen.length > 0 && <ThreeColours only={seen} />}
      {notes.map((f) => (
        <div key={f.id} className="mt-3">
          <ThreeColours only={[f.id]} />
          {f.rules.map((r) => (
            <div key={r.id} className="ml-[1.6rem] border-t border-ink/10 py-2">
              <Examples words={r.words} />
              <p className="text-sm leading-relaxed text-ink/70">
                <span className="text-ink">{text(r.id).label}.</span> {text(r.id).description}
              </p>
            </div>
        ))}
          </div>
        ))}
      {tajweedAll && (
        <>
          <p className="mt-0.5 text-sm text-ink/70">{t("Tryck på en färg för att se hur orden läses.", "Press a colour to see how the words are read.")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {rules.map(({ id }) => (
              <button key={id} type="button" aria-expanded={picked === id} onClick={() => setPicked(picked === id ? null : id)} className="colour" style={{ color: RULES[id].swatch }}>
                <span aria-hidden className="h-3 w-3 shrink-0 rounded-full bg-current" />
                {text(id).label}
              </button>
            ))}
          </div>
          <div role="status">
            {open && (
              <div className="mt-2 border-l-4 py-1 pl-3.5" style={{ borderColor: RULES[open.id].swatch }}>
                <p className="text-base leading-relaxed text-ink">{text(open.id).description}</p>
                <Examples words={open.words} most={deep ? undefined : 4} />
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
