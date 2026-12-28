"use client";

import Link from "next/link";
import { useSettings } from "@/lib/settings";
import { useT, type T } from "@/lib/i18n";
import PageHeader from "./PageHeader";

/** A text in Swedish and English, or one that is the same in both. */
export type Text = string | [sv: string, en: string];

export interface Source {
  name: Text;
  what: Text;
  licence: Text;
  url: string;
  note?: Text;
}

const pick = (x: Text, t: T) => (typeof x === "string" ? x : t(x[0], x[1]));
const H2 = "font-serif text-[1.65rem] leading-tight text-ink lg:text-[2rem]";

function List({ items }: { items: Source[] }) {
  const t = useT();
  return (
    <ul className="rows mt-1">
      {items.map((s) => (
        <li key={s.url + pick(s.name, t)} className="min-w-0 break-words border-b border-ink/10 pb-4 pt-1">
          <a href={s.url} target="_blank" rel="noopener noreferrer" className="flex min-h-12 items-center text-[19px] text-emerald-bright underline underline-offset-4">
            {pick(s.name, t)}
          </a>
          <p className="text-[18px] text-ink">{pick(s.what, t)}</p>
          <p className="mt-1 text-sm text-ink/70">
            {t("Licens", "Licence")}: {pick(s.licence, t)}
          </p>
          {s.note && <p className="text-sm text-ink/70">{pick(s.note, t)}</p>}
        </li>
      ))}
    </ul>
  );
}

/** The about page. The sources are written in app/about/page.tsx. */
export default function AboutView({
  data,
  dua,
  models,
  libs,
  tajweedMeasured,
  tajweedEdges,
  version,
}: {
  data: Source[];
  dua: Source[];
  models: Source[];
  libs: Source[];
  /** On Swedish and on English. */
  tajweedMeasured: [React.ReactNode, React.ReactNode];
  tajweedEdges: [React.ReactNode, React.ReactNode];
  version: string;
}) {
  const t = useT();
  const en = useSettings().lang === "en" ? 1 : 0;
  const limit = "border-b border-ink/10 py-3 text-[18px] text-ink";
  return (
    <>
      <PageHeader title={t("Om Dugsi", "About Dugsi")} back={{ href: "/settings/", label: t("Tillbaka till inställningar", "Back to settings") }} />
      <main className="page enter space-y-10 pb-10 pt-4">
        <p className="text-[19px] text-ink">
          {t(
            "Gratis, utan reklam och utan spårning. Allt körs i din webbläsare. Bara det du har gjort synkas om du loggar in.",
            "Free, no ads, no tracking. Everything runs in your browser; only your progress syncs if you sign in.",
          )}
        </p>

        <section>
          <h2 className={H2}>{t("Vad Dugsi inte klarar", "Honest limits")}</h2>
          <ul className="rows mt-1">
            <li className={limit}>
              {t(
                "Taligenkänningen kan höra fel på klassisk arabiska. Ett ord som markeras fel kan bero på den, inte på dig.",
                "Speech recognition can misread classical Arabic. A word marked wrong may be the recogniser, not you.",
              )}
            </li>
            <li className={limit}>
              {t(
                "När Koranmodellen är klar på din enhet sköter den allt lyssnande och din röst stannar på enheten. Innan den har laddats ner första gången, eller där den inte kan köras, eller om du stänger av den, lyssnar webbläsarens taltjänst i stället. I Chrome skickar den tjänsten ljudet till Google för att göra det till text.",
                "When the Quran model is ready on your device, it does all the listening and your voice stays on the device. Until it has downloaded the first time, or where it cannot run, or if you switch it off, your browser's speech service listens instead, and in Chrome that service sends the audio to Google to turn it into text.",
              )}
            </li>
            <li className={`${limit} lg:col-span-2`}>
              {t("Råden om tajwid är tips från en liten modell, än så länge på dator.", "Tajweed remarks are hints from a small model, on a computer for now.")} {tajweedMeasured[en]}{" "}
              {t("Att inget råd kommer betyder inte att allt var rätt.", "No remark does not mean no slip.")} {tajweedEdges[en]}{" "}
              {t("Den bedömer inte tunga och lätta bokstäver eller var i munnen en bokstav bildas.", "It does not judge heavy and light letters or where a letter is made in the mouth.")}
            </li>
            <li className={limit}>
              {t(
                "Duornas inspelningar spelas upp direkt från hisnmuslim.com när du trycker på spela, så den sidan ser förfrågan som vilken webbplats som helst. Själva texten finns i appen.",
                "The dua recordings are streamed from hisnmuslim.com when you press play, so that site sees the request like any website does. The text itself is in the app.",
              )}
            </li>
            <li className={limit}>{t("Lär dig alltid tajwid med en kunnig lärare. Dugsi är ett hjälpmedel för att öva.", "Always learn tajweed with a qualified teacher. Dugsi is a practice aid.")}</li>
          </ul>
        </section>

        <section>
          <h2 className={H2}>{t("Korantext, betydelse och ljud", "Quran text, translation and audio")}</h2>
          <List items={data} />
        </section>

        <section>
          <h2 className={H2}>{t("Duor och adhkar", "Dua and adhkar")}</h2>
          <List items={dua} />
        </section>

        <section>
          <h2 className={H2}>{t("Modeller för tal och AI", "Speech and AI models")}</h2>
          <List items={models} />
          <p className="mt-3 text-sm text-ink/70">
            {t(
              "Modellerna laddas ner första gången de används (från Hugging Face och jsDelivr, tajwidmodellen från Dugsi självt) och sparas av din webbläsare. Dugsi laddar inte upp något ljud. Enda undantaget är webbläsarens taltjänst som beskrivs ovan.",
              "The models download on first use (from Hugging Face and jsDelivr, the tajweed model from Dugsi itself) and are cached by your browser. Dugsi itself uploads no audio; the one exception is the browser speech service described above.",
            )}
          </p>
        </section>

        <section>
          <h2 className={H2}>{t("Bibliotek med öppen källkod", "Open-source libraries")}</h2>
          <List items={libs} />
        </section>

        <div className="text-sm text-ink/70">
          <p>{t("Dugsi har ingen koppling till Tanzil, Tarteel, EveryAyah eller något av projekten ovan.", "Dugsi is not affiliated with Tanzil, Tarteel, EveryAyah or any of the projects above.")}</p>
          <div className="flex flex-wrap items-center gap-x-6">
            <Link href="/" className="flex min-h-12 items-center underline underline-offset-4">
              {t("Till startsidan", "Back to the start")}
            </Link>
            <span>
              {t("Version", "Version")} {version}
            </span>
          </div>
        </div>
      </main>
    </>
  );
}
