"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { surahMeta } from "@/lib/quran";
import { setReading } from "@/lib/reading-store";
import { getPlace, type Place } from "@/lib/reader-store";
import { duaNow } from "@/lib/dua/now";
import { getMoment } from "@/lib/dua/moments";
import { momentName } from "@/lib/dua/names";
import { formatTime } from "@/lib/prayer-times";
import { dayText, nextInWords } from "@/lib/prayer-words";
import { useSettings } from "@/lib/settings";
import { useT } from "@/lib/i18n";
import { useNow } from "@/lib/use-now";
import Himmel from "./Himmel";
import { Icon, type IconName } from "./Icon";
import PageHeader from "./PageHeader";

/** The front door: the sky and the next prayer, and the two things to do now. */
export default function Home() {
  const t = useT();
  const { lang } = useSettings();
  const now = useNow(5000);
  const next = now ? nextInWords(now, lang) : null;
  const moment = now ? getMoment(duaNow(now).moments[0]) : null;
  // Read after mounting: the page is made without knowing the device.
  const [place, setPlace] = useState<Place | null>(null);
  useEffect(() => setPlace(getPlace()), []);
  const at = place ?? { surah: 1, verse: 1 };

  return (
    <>
      <PageHeader phone={false} right={<Settings />} />
      <main className="front enter">
        <h1 className="sr-only">Dugsi</h1>
        <Himmel now={now} className="min-h-[330px] max-lg:[@media(max-height:480px)]:min-h-0">
          <div className="flex min-h-12 items-center justify-between">
            <p className="text-lg lg:text-[21px]">{now ? dayText(now, lang) : " "}</p>
            <span className="-mr-3 lg:hidden">
              <Settings />
            </span>
          </div>
          <div className={next ? "" : "invisible"}>
            <p className="mt-3.5 text-[19px] lg:mt-5 lg:text-[21px]">{t("Nästa bön", "Next prayer")}</p>
            <p className="next-prayer my-1.5">
              {next?.name ?? "Fajr"} {next ? formatTime(next.time) : "00:00"}
            </p>
            <p className="text-[19px] lg:text-2xl">
              {next?.tomorrow ? t("I morgon, om", "Tomorrow, in") : t("Om", "In")} {next?.until ?? "0 min"}
            </p>
          </div>
        </Himmel>
        <div className="grid content-center gap-3 px-[var(--gutter)] py-5 lg:grid-cols-2 lg:gap-5 lg:py-8">
          <Step
            href="/quran"
            icon="book"
            title={place ? t("Fortsätt läsa", "Keep reading") : t("Läs Koranen", "Read the Quran")}
            sub={`${surahMeta(at.surah)!.transliteration}, ${t("vers", "verse")} ${at.verse}`}
            onClick={() => setReading({ surah: at.surah, verse: at.verse, range: null, mode: "listen" })}
            main
          />
          <Step href={moment ? `/dua?m=${moment.id}` : "/dua"} icon="hands" title={moment ? momentName(moment, lang) : t("Dagens duor", "Duas for today")} sub={t("Passar just nu", "Right for now")} />
        </div>
      </main>
    </>
  );
}

function Settings() {
  const t = useT();
  return (
    <Link href="/settings" aria-label={t("Inställningar", "Settings")} className="icon-btn">
      <Icon name="gear" />
    </Link>
  );
}

function Step({ href, icon, title, sub, main, onClick }: { href: string; icon: IconName; title: string; sub: string; main?: boolean; onClick?: () => void }) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={`press flex min-h-[76px] items-center gap-4 rounded-2xl border px-5 py-3 lg:min-h-[112px] lg:gap-6 lg:px-8 ${main ? "border-emerald bg-emerald text-white" : "border-ink/15 text-ink hover:border-emerald-bright"}`}
    >
      <Icon name={icon} className="h-[26px] w-[26px] lg:h-[34px] lg:w-[34px]" />
      <span className="min-w-0 flex-1">
        <strong className="block text-[19px] font-semibold leading-snug lg:text-2xl">{title}</strong>
        <span className={`block text-sm lg:text-lg ${main ? "text-white/90" : "text-ink/70"}`}>{sub}</span>
      </span>
      <Icon name="chevron" />
    </Link>
  );
}
