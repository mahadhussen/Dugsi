import { useT } from "@/lib/i18n";
import { useSettings } from "@/lib/settings";
import type { RuleId } from "@/lib/quran/types";
import { RULES } from "@/lib/tajweed/rules";

// Grouped the way a teacher takes them up.
export const GROUPS: { title: string; sv: string; rules: RuleId[] }[] = [
  { title: "Madd", sv: "Madd", rules: ["madd_lazim", "madd_muttasil", "madd_munfasil", "madd_aarid", "madd_natural"] },
  { title: "Noon and meem", sv: "Noon och meem", rules: ["ghunnah", "ikhfa", "iqlab", "idgham_ghunnah", "idgham", "ikhfa_shafawi", "idgham_shafawi"] },
  { title: "Lām", sv: "Lām", rules: ["lam_jalalah", "sun_letter", "moon_letter"] },
  { title: "Other", sv: "Övrigt", rules: ["qalqalah", "tafkheem", "shaddah"] },
];

/** Tajweed legend: the colour key for the whole app. */
export default function Legend() {
  const t = useT();
  const { lang } = useSettings();
  return (
    <div>
      <h3 className="font-serif text-[1.65rem] leading-tight text-ink">{t("Tajwidfärgerna", "Tajweed colours")}</h3>
      <p className="mb-4 mt-1 text-sm text-ink/70">{t("Ett ord med flera regler får färgen för en av dem.", "A word with several rules shows the colour of one of them.")}</p>
      {/* columns, not a grid: the groups are of very different lengths */}
      <div className="columns-[17rem] gap-x-10">
        {GROUPS.map((g) => (
          <section key={g.title} className="mb-5">
            <h4 className="border-b border-ink/10 pb-1 text-[19px] text-ink">{t(g.sv, g.title)}</h4>
            <ul>
              {g.rules.map((id) => {
                const r = RULES[id];
                return (
                  <li key={id} className="flex break-inside-avoid items-start gap-3 border-b border-ink/10 py-2.5">
                    <span className="mt-2 h-3.5 w-3.5 shrink-0 rounded-full" style={{ backgroundColor: r.swatch }} aria-hidden />
                    <span className="text-sm">
                      <span className="block text-[18px]" style={{ color: r.swatch }}>
                        {lang === "en" ? r.label : r.sv.label}
                      </span>
                      <span className="text-ink/70">{lang === "en" ? r.description : r.sv.description}</span>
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
