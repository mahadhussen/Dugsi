"use client";

import { useT } from "@/lib/i18n";
import { useSettings, updateSettings } from "@/lib/settings";
import { useAuth } from "@/lib/supabase/AuthProvider";
import type { Stats } from "@/lib/supabase/progress";

interface Goal {
  key: "dailyMinutes" | "dailySessions" | "weeklyVerses" | "monthlyMemorise";
  label: string;
  period: string;
  done: number;
  unit: string;
  min: number;
  max: number;
  step: number;
}

/** Goals, how far you have come, and +/- to change them. Goals sync with the account. */
export default function GoalsPanel({ stats, editable = true }: { stats: Stats; editable?: boolean }) {
  const t = useT();
  const settings = useSettings();
  const { user } = useAuth();
  const goals: Goal[] = [
    { key: "dailyMinutes", label: t("Minuter", "Minutes"), period: t("i dag", "today"), done: Math.round(stats.todaySeconds / 60), unit: "min", min: 1, max: 240, step: 5 },
    { key: "dailySessions", label: t("Gånger du läst själv", "Recitations"), period: t("i dag", "today"), done: stats.todayCount, unit: "", min: 1, max: 20, step: 1 },
    { key: "weeklyVerses", label: t("Lästa verser", "Verses recited"), period: t("senaste 7 dagarna", "last 7 days"), done: stats.weekVerses, unit: "", min: 1, max: 2000, step: 5 },
    { key: "monthlyMemorise", label: t("Inlärda verser", "Verses memorised"), period: t("senaste 30 dagarna", "last 30 days"), done: stats.monthMemorised, unit: "", min: 1, max: 1000, step: 5 },
  ];
  const set = (g: Goal, v: number) => updateSettings({ [g.key]: Math.max(g.min, Math.min(g.max, v)) }, user?.id ?? null);

  return (
    <ul className="rows">
      {goals.map((g) => {
        const target = settings[g.key];
        const pct = Math.min(100, (g.done / target) * 100);
        return (
          <li key={g.key} className="flex min-h-16 items-center gap-3 border-b border-ink/10 py-3">
            <div className="min-w-0 flex-1">
              <p className="text-[18px] leading-snug text-ink">
                {g.label} <span className="text-sm text-ink/70">{g.period}</span>
              </p>
              <p className="text-sm text-ink/70">
                {g.done} {t("av", "of")} {target}
                {g.unit ? ` ${g.unit}` : ""}
              </p>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-ink/10">
                <div className="h-full rounded-full" style={{ width: `${pct > 0 ? Math.max(2, pct) : 0}%`, backgroundColor: "var(--chart-4)" }} />
              </div>
            </div>
            {editable && (
              <div className="flex shrink-0 gap-2">
                <Step sign="−" label={`${t("Sänk målet", "Lower the goal")}: ${g.label}`} onClick={() => set(g, target - g.step)} disabled={target <= g.min} />
                <Step sign="+" label={`${t("Höj målet", "Raise the goal")}: ${g.label}`} onClick={() => set(g, target + g.step)} disabled={target >= g.max} />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Step({ sign, label, onClick, disabled }: { sign: string; label: string; onClick: () => void; disabled: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={label} className="icon-btn border border-ink/20 text-2xl">
      {sign}
    </button>
  );
}
