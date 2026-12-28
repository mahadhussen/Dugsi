"use client";

import { localeOf, useT } from "@/lib/i18n";
import { useSettings } from "@/lib/settings";
import type { DayStat } from "@/lib/supabase/progress";
import { dayKey } from "@/lib/uid";

/** Minutes recited per day over the last 7 days, against the daily goal. */
export default function WeekBars({ days, goalMinutes, now = new Date() }: { days: Record<string, DayStat>; goalMinutes: number; now?: Date }) {
  const t = useT();
  const { lang } = useSettings();
  const items: { label: string; long: string; minutes: number; today: boolean }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const st = days[dayKey(d)];
    items.push({
      label: d.toLocaleDateString(localeOf(lang), { weekday: "short" }),
      long: d.toLocaleDateString(localeOf(lang), { weekday: "long" }),
      minutes: st ? st.seconds / 60 : 0,
      today: i === 0,
    });
  }
  const max = Math.max(goalMinutes, ...items.map((x) => x.minutes), 1);
  const summary = `${t("Minuter per dag de senaste 7 dagarna. Målet är", "Minutes per day over the last 7 days. The goal is")} ${goalMinutes}. ${items
    .map((x) => `${x.long} ${Math.round(x.minutes)}`)
    .join(", ")}.`;

  return (
    <div role="img" aria-label={summary}>
      <div className="relative flex h-28 items-end border-b border-ink/10">
        <div className="absolute inset-x-0 border-t border-dashed" style={{ bottom: `${(goalMinutes / max) * 100}%`, borderColor: "var(--chart-3)" }} />
        {items.map((it, i) => (
          <div key={i} className="flex h-full flex-1 items-end justify-center" title={`${it.long}: ${Math.round(it.minutes)} min`}>
            <div
              className="w-2.5 rounded-t-full"
              style={{
                height: it.minutes > 0 ? `max(3px, ${(it.minutes / max) * 100}%)` : 0,
                backgroundColor: it.minutes >= goalMinutes ? "var(--chart-4)" : "var(--chart-2)",
              }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1 flex text-xs">
        {items.map((it, i) => (
          <span key={i} className={`flex-1 text-center ${it.today ? "text-ink underline underline-offset-4" : "text-ink/70"}`}>
            {it.label}
          </span>
        ))}
      </div>
      <p className="mt-2 text-sm text-ink/70">
        {t(`Den streckade linjen är målet, ${goalMinutes} min.`, `The dashed line is the goal, ${goalMinutes} min.`)}
      </p>
    </div>
  );
}
