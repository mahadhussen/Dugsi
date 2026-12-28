"use client";

import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import { useT } from "@/lib/i18n";

/** An address that leads nowhere (out/404.html on the server). */
export default function NotFound() {
  const t = useT();
  return (
    <>
      <PageHeader phone={false} />
      <main className="page flex min-h-[70vh] flex-col items-center justify-center gap-4 text-center">
        <h1 className="font-serif text-[1.75rem] leading-tight text-ink lg:text-[2.1rem]">{t("Sidan finns inte", "This page does not exist")}</h1>
        <p className="text-[19px] text-ink/70">{t("Adressen kan vara fel eller gammal.", "The address may be wrong or old.")}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/" className="btn-primary">
            {t("Till startsidan", "To the start page")}
          </Link>
          <Link href="/surahs/" className="btn-quiet">
            {t("Öppna Koranen", "Open the Quran")}
          </Link>
        </div>
      </main>
    </>
  );
}
