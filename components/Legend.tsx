import type { RuleId } from "@/lib/quran/types";
import { RULES } from "@/lib/tajweed/rules";

// Grouped the way a teacher takes them up.
export const GROUPS: { title: string; rules: RuleId[] }[] = [
  { title: "Madd", rules: ["madd_lazim", "madd_muttasil", "madd_munfasil", "madd_aarid", "madd_natural"] },
  { title: "Noon and meem", rules: ["ghunnah", "ikhfa", "iqlab", "idgham_ghunnah", "idgham", "ikhfa_shafawi", "idgham_shafawi"] },
  { title: "Lām", rules: ["lam_jalalah", "sun_letter", "moon_letter"] },
  { title: "Other", rules: ["qalqalah", "tafkheem", "shaddah"] },
];

/** Tajweed legend — the colour key for the whole app. */
export default function Legend() {
  return (
    <div className="rounded-2xl border border-ink/10 bg-surface p-5 shadow-soft sm:p-6">
      <div className="mb-1 flex items-center gap-2">
        <span className="h-5 w-1.5 rounded-full bg-gold" />
        <h3 className="text-sm font-semibold uppercase tracking-wide text-ink/70">Tajweed guide</h3>
      </div>
      <p className="mb-4 text-sm text-ink/60">A word with several rules shows the colour of one of them.</p>
      {/* columns, not a grid: the groups are of very different lengths */}
      <div className="columns-[17rem] gap-x-8">
        {GROUPS.map((g) => (
          <section key={g.title} className="mb-5">
            <h4 className="mb-2 border-b border-ink/10 pb-1 text-base font-extrabold text-ink">{g.title}</h4>
            <ul className="space-y-3">
              {g.rules.map((id) => {
                const r = RULES[id];
                return (
                  <li key={id} className="flex break-inside-avoid items-start gap-2.5 text-sm">
                    <span className="mt-1 h-3.5 w-3.5 shrink-0 rounded-full ring-2 ring-ink/20" style={{ backgroundColor: r.swatch }} aria-hidden />
                    <span>
                      <span className="font-semibold" style={{ color: r.swatch }}>
                        {r.label}
                      </span>
                      <span className="text-ink/60"> — {r.description}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
