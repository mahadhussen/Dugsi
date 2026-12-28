"use client";

import { localeOf, useT } from "@/lib/i18n";
import { useSettings } from "@/lib/settings";
import type { DayStat } from "@/lib/supabase/progress";
import { dayKey } from "@/lib/uid";

const WEEKS = 16;
// One hue, light → dark (sequential): minutes recited that day.
const STEPS = ["var(--chart-0)", "var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)"];

function level(seconds: number, sessions: number): number {
  if (sessions === 0) return 0;
  const min = seconds / 60;
  if (min < 3) return 1;
  if (min < 10) return 2;
  if (min < 20) return 3;
  return 4;
}

/** The days you recited over the last 16 weeks. */
export default function StreakCalendar({ days, now = new Date() }: { days: Record<string, DayStat>; now?: Date }) {
  const t = useT();
  const { lang } = useSettings();
  // Grid columns are weeks (oldest → newest), rows Monday → Sunday.
  const end = new Date(now);
  end.setHours(0, 0, 0, 0);
  const endDow = (end.getDay() + 6) % 7; // Monday = 0
  const start = new Date(end);
  start.setDate(end.getDate() - endDow - (WEEKS - 1) * 7);

  const cells: { key: string; date: string; col: number; row: number; stat?: DayStat; future: boolean }[] = [];
  const monthLabels: { col: number; label: string }[] = [];
  let lastMonth = -1;
  for (let i = 0; i < WEEKS * 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const col = Math.floor(i / 7);
    const row = i % 7;
    const key = dayKey(d);
    if (row === 0 && d.getMonth() !== lastMonth) {
      lastMonth = d.getMonth();
      monthLabels.push({ col, label: d.toLocaleDateString(localeOf(lang), { month: "short" }) });
    }
    cells.push({ key, date: d.toLocaleDateString(localeOf(lang), { day: "numeric", month: "long" }), col, row, stat: days[key], future: d.getTime() > end.getTime() });
  }
  // A month with only a week or two left at the start would write over the next.
  if (monthLabels.length > 1 && monthLabels[1].col - monthLabels[0].col < 3) monthLabels.shift();

  const size = 15;
  const gap = 4;
  const top = 24;
  const w = WEEKS * (size + gap) + 16;
  const h = top + 7 * (size + gap);
  const read = cells.filter((c) => c.stat?.sessions);
  const minutes = Math.round(read.reduce((a, c) => a + c.stat!.seconds, 0) / 60);
  const summary = t(
    `De senaste 16 veckorna har du läst själv ${read.length} ${read.length === 1 ? "dag" : "dagar"}, ${minutes} ${minutes === 1 ? "minut" : "minuter"} sammanlagt.`,
    `In the last 16 weeks you recited on ${read.length} ${read.length === 1 ? "day" : "days"}, ${minutes} ${minutes === 1 ? "minute" : "minutes"} in all.`,
  );

  return (
    <div>
      <div className="overflow-x-auto">
        <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} className="block" role="img" aria-label={summary}>
          {monthLabels.map((m) => (
            <text key={m.col + m.label} x={m.col * (size + gap)} y={15} fontSize="15" fill="var(--chart-text)">
              {m.label}
            </text>
          ))}
          {cells.map((c) => {
            const lv = c.stat ? level(c.stat.seconds, c.stat.sessions) : 0;
            const min = c.stat ? Math.round(c.stat.seconds / 60) : 0;
            const label = c.stat
              ? `${c.date}: ${min} min, ${c.stat.verses} ${c.stat.verses === 1 ? t("vers", "verse") : t("verser", "verses")}, ${t("bästa poäng", "best score")} ${c.stat.bestScore}`
              : `${c.date}: ${t("inget läst", "nothing recited")}`;
            return (
              <rect
                key={c.key}
                x={c.col * (size + gap)}
                y={top + c.row * (size + gap)}
                width={size}
                height={size}
                rx={4}
                fill={c.future ? "transparent" : STEPS[lv]}
              >
                <title>{label}</title>
              </rect>
            );
          })}
        </svg>
      </div>
      <div className="mt-2 flex items-center gap-1.5 text-xs text-ink/70">
        {t("Lite", "Less")}
        {STEPS.map((c) => (
          <span key={c} className="inline-block h-3 w-3 rounded-[3px]" style={{ backgroundColor: c }} />
        ))}
        {t("Mycket", "More")}
      </div>
    </div>
  );
}
