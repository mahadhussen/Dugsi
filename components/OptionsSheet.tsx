"use client";

import Link from "next/link";
import { useState } from "react";
import { useT } from "@/lib/i18n";
import { pageOf } from "@/lib/quran/layout";
import { rememberPlace } from "@/lib/reader-store";
import { setReading, type Range } from "@/lib/reading-store";
import { useAuth } from "@/lib/supabase/AuthProvider";
import { resetFurthest } from "@/lib/supabase/progress";
import { Icon } from "./Icon";
import { Group, PageSettings, ReciteSettings, Row } from "./SettingsParts";
import Sheet from "./Sheet";

/** Everything optional while reading: what belongs to what is being done first
 *  (`children`), then the page itself. */
export default function OptionsSheet({ surahId, ayahCount, range, reciting, busy, onClose, children }: { surahId: number; ayahCount: number; range: Range | null; reciting: boolean; busy: boolean; onClose: () => void; children?: React.ReactNode }) {
  const t = useT();
  const userId = useAuth().user?.id ?? null;
  const startOver = () => {
    if (reciting) resetFurthest(userId, surahId);
    rememberPlace(surahId, 1, pageOf(surahId, 1));
    setReading({ verse: 1, range: null });
    onClose();
  };
  return (
    <Sheet title={t("Läsning", "Reading")} onClose={onClose} tall={false}>
      <div className="min-h-0 flex-1 divide-y divide-ink/10 overflow-y-auto px-5">
        {children}
        {reciting && ayahCount > 10 && !busy && <Passage surahId={surahId} ayahCount={ayahCount} range={range} onDone={onClose} />}
        <PageSettings />
        {reciting && <ReciteSettings />}
        <div className="py-3">
          {!busy && (
            <button onClick={startOver} className="flex min-h-[56px] w-full items-center gap-3 text-left text-lg text-ink">
              <Icon name="repeat" />
              {t("Börja om från vers 1", "Start again from verse 1")}
            </button>
          )}
          {!busy && (
            <Link href="/settings/" className="flex min-h-[56px] items-center gap-3 text-lg text-ink">
              <Icon name="gear" />
              {t("Alla inställningar", "All settings")}
            </Link>
          )}
        </div>
      </div>
      <div className="border-t border-ink/10 p-3">
        <button onClick={onClose} className="btn-primary w-full">
          {t("Klar", "Done")}
        </button>
      </div>
    </Sheet>
  );
}

/** Practise a few verses as if they were a short surah. */
function Passage({ surahId, ayahCount, range, onDone }: { surahId: number; ayahCount: number; range: Range | null; onDone: () => void }) {
  const t = useT();
  const [from, setFrom] = useState(String(range?.from ?? 1));
  const [to, setTo] = useState(String(range?.to ?? Math.min(ayahCount, 5)));
  const use = () => {
    const f = Math.max(1, Math.min(ayahCount, Number(from) || 1));
    const last = Math.max(f, Math.min(ayahCount, Number(to) || f));
    setReading({ range: { from: f, to: last }, verse: f });
    onDone();
  };
  return (
    <Group title={t("Öva några verser", "Practise a few verses")}>
      <Row>
        <p className="mb-3 text-sm text-ink/70">
          {t(`Suran har ${ayahCount} verser. Bara de du väljer bedöms.`, `The surah has ${ayahCount} verses. Only the ones you choose are judged.`)}
        </p>
        <div className="flex flex-wrap items-end gap-3">
          <NumberBox label={t("Från vers", "From verse")} value={from} onChange={setFrom} max={ayahCount} />
          <NumberBox label={t("Till vers", "To verse")} value={to} onChange={setTo} max={ayahCount} />
          <button onClick={use} className="btn-outline flex-1 whitespace-nowrap">
            {t("Öva dem", "Practise")}
          </button>
          {range && (
            <button
              onClick={() => {
                setReading({ range: null });
                onDone();
              }}
              className="btn-quiet w-full"
            >
              {t("Hela suran igen", "The whole surah again")}
            </button>
          )}
        </div>
      </Row>
    </Group>
  );
}

function NumberBox({ value, onChange, max, label }: { value: string; onChange: (v: string) => void; max: number; label: string }) {
  return (
    <label className="text-sm text-ink/70">
      <span className="block pb-1">{label}</span>
      <input
        type="number"
        min={1}
        max={max}
        inputMode="numeric"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-[58px] w-24 rounded-2xl border border-ink/40 bg-surface text-center text-xl text-ink outline-none focus:border-emerald-bright focus:ring-2 focus:ring-emerald-bright"
      />
    </label>
  );
}
