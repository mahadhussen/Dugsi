"use client";

import Link from "next/link";
import { useT } from "@/lib/i18n";
import { useReciter } from "@/lib/reciter-store";
import { useAuth } from "@/lib/supabase/AuthProvider";
import AccountButton from "./AccountButton";
import { Icon, type IconName } from "./Icon";
import PageHeader from "./PageHeader";
import ReciterAvatar from "./ReciterAvatar";
import ReciterPicker from "./ReciterPicker";
import ReminderSettings from "./ReminderSettings";
import { AppSettings, Group, PageSettings, ReciteSettings } from "./SettingsParts";

/** Every setting in one place, in as many columns as the screen has room for. */
export default function SettingsView() {
  const t = useT();
  const { reciter } = useReciter();
  const { configured } = useAuth();
  return (
    <>
      <PageHeader back={{ href: "/", label: t("Hem", "Home") }} title={t("Inställningar", "Settings")} />
      <ReciterPicker />
      <main className="grid grid-cols-1 items-start gap-x-[clamp(32px,4vw,80px)] px-[var(--gutter)] pb-12 md:grid-cols-2 xl:grid-cols-3">
        <div>
          <AppSettings />
          <Group title={t("Röst", "Voice")}>
            <button onClick={() => window.dispatchEvent(new Event("dugsi:open-reciters"))} className="press flex min-h-[80px] w-full items-center gap-4 py-2 text-left">
              <ReciterAvatar reciter={reciter} size={56} />
              <span className="min-w-0 flex-1 truncate text-lg text-ink">{reciter.name}</span>
              <span className="text-base text-emerald-bright">{t("Byt", "Change")}</span>
            </button>
          </Group>
          <Group title={t("Mer", "More")}>
            <Row href="/progress/" icon="chart">
              {t("Framsteg", "Progress")}
            </Row>
            <Row href="/about/" icon="info">
              {t("Om Dugsi", "About Dugsi")}
            </Row>
          </Group>
        </div>
        <div>
          <PageSettings />
          <Group title={t("Påminnelse", "Reminder")}>
            <ReminderSettings />
          </Group>
          {configured && (
          <Group title={t("Konto", "Account")}>
            <div className="py-3">
              <AccountButton inline />
            </div>
          </Group>
          )}
        </div>
        <ReciteSettings />
      </main>
    </>
  );
}

function Row({ href, icon, children }: { href: string; icon: IconName; children: React.ReactNode }) {
  return (
    <Link href={href} className="press flex min-h-[64px] items-center gap-4 text-lg text-ink">
      <Icon name={icon} />
      <span className="flex-1">{children}</span>
      <Icon name="chevron" className="h-6 w-6 text-ink/70" />
    </Link>
  );
}
