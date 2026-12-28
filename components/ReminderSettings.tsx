"use client";

import { useEffect, useState } from "react";
import { useSettings, updateSettings } from "@/lib/settings";
import { useT } from "@/lib/i18n";
import { Switch } from "./SettingsParts";
import { useAuth } from "@/lib/supabase/AuthProvider";
import {
  notificationPermission,
  requestNotificationPermission,
  reminderIcs,
  showReminderNotification,
  type NotifyPermission,
} from "@/lib/reminders";

const DAY_INDEX = [1, 2, 3, 4, 5, 6, 0]; // JS getDay() values, Monday first

/** Daily study reminder: a notification while Dugsi is open, and a calendar
 *  file for when it is not. Honest about what a web app can and cannot do. */
export default function ReminderSettings() {
  const t = useT();
  const settings = useSettings();
  const days = [t("Mån", "Mon"), t("Tis", "Tue"), t("Ons", "Wed"), t("Tor", "Thu"), t("Fre", "Fri"), t("Lör", "Sat"), t("Sön", "Sun")];
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [perm, setPerm] = useState<NotifyPermission>("default");
  const [tested, setTested] = useState<"sent" | "blocked" | null>(null);
  useEffect(() => setPerm(notificationPermission()), []);

  const toggleEnabled = async () => {
    if (!settings.reminderEnabled) {
      const p = await requestNotificationPermission();
      setPerm(p);
    }
    updateSettings({ reminderEnabled: !settings.reminderEnabled }, userId);
  };
  const toggleDay = (d: number) => {
    const cur = new Set(settings.reminderDays);
    if (cur.has(d)) cur.delete(d);
    else cur.add(d);
    updateSettings({ reminderDays: Array.from(cur) }, userId);
  };
  const test = async () => {
    const p = await requestNotificationPermission();
    setPerm(p);
    const ok = p === "granted" && (await showReminderNotification(t("Så här ser din påminnelse ut.", "This is what your reminder looks like.")));
    setTested(ok ? "sent" : "blocked");
  };
  const downloadIcs = () => {
    const url = typeof window !== "undefined" ? window.location.origin + (process.env.NEXT_PUBLIC_BASE_PATH ?? "") + "/" : "";
    const blob = new Blob([reminderIcs(settings, new Date(), url)], { type: "text/calendar" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = t("dugsi-paminnelse.ics", "dugsi-reminder.ics");
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };

  return (
    <div>
      <Switch label={t("Daglig påminnelse", "Daily reminder")} hint={t("Vid den tid du väljer", "At the time you choose")} on={settings.reminderEnabled} onChange={() => void toggleEnabled()} />
      {settings.reminderEnabled && <>
      <label className="flex min-h-[72px] items-center justify-between gap-4 border-b border-ink/10 py-3">
        <span className="text-[19px] text-ink">{t("Tid", "Time")}</span>
        <input
          type="time"
          value={settings.reminderTime}
          onChange={(e) => updateSettings({ reminderTime: e.target.value }, userId)}
          className="h-12 rounded-xl border border-ink/20 bg-surface px-3 text-[19px] text-ink"
        />
      </label>

      <div className="border-b border-ink/10 py-3">
        <p className="text-[19px] text-ink">{t("Dagar", "Days")}</p>
        <p className="text-sm text-ink/70">{t("Väljer du ingen dag gäller det alla dagar.", "If no day is chosen it means every day.")}</p>
        <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-7" role="group" aria-label={t("Dagar", "Days")}>
          {days.map((label, i) => {
            const d = DAY_INDEX[i];
            return (
              <button key={d} onClick={() => toggleDay(d)} aria-pressed={settings.reminderDays.includes(d)} className="choice">
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-3 py-4">
        <div className="grid gap-2 sm:grid-cols-2">
          <button onClick={() => void test()} className="btn-quiet">
            {t("Skicka en testnotis", "Send a test notification")}
          </button>
          <button onClick={downloadIcs} className="btn-outline">
            {t("Lägg till i kalendern (.ics)", "Add to my calendar (.ics)")}
          </button>
        </div>
        {tested && (
          <p role="status" className="text-sm text-ink">
            {tested === "sent"
              ? t("Skickad. Titta bland dina notiser.", "Sent. Check your notifications.")
              : t("Notiser är blockerade. Tillåt dem i webbläsarens inställningar för sidan.", "Notifications are blocked. Allow them in your browser settings for this site.")}
          </p>
        )}
        <p className="text-sm text-ink/70">
          {perm === "denied"
            ? t(
                "Notiser är blockerade för Dugsi i den här webbläsaren. Tillåt dem i inställningarna för sidan, eller använd kalenderfilen.",
                "Notifications are blocked for Dugsi in this browser. Allow them in the site settings, or use the calendar file.",
              )
            : perm === "unsupported"
              ? t(
                  "Den här webbläsaren kan inte visa notiser. Använd kalenderfilen. Den ringer på alla telefoner.",
                  "This browser cannot show notifications. Use the calendar file instead. It rings on any phone.",
                )
              : t(
                  "Notiser kommer bara när Dugsi är öppen, i en flik eller startad från hemskärmen. Vill du bli påmind även när appen är stängd, lägg till i kalendern. Den upprepas av sig själv.",
                  "Notifications fire only while Dugsi is open, in a tab or started from your home screen. For a reminder even when the app is closed, add it to your calendar. It repeats by itself.",
                )}
        </p>
      </div>
      </>}
    </div>
  );
}
