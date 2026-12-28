"use client";

import { useT } from "@/lib/i18n";

// Segment error boundary: a thrown render error shows a calm recovery page
// instead of a white screen. Recitation, progress and recordings are unaffected.
export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useT();
  return (
    <main className="page flex min-h-[70vh] flex-col items-center justify-center gap-4 bg-shell text-center">
      <h1 className="font-serif text-[1.75rem] leading-tight text-ink lg:text-[2.1rem]">{t("Något gick fel", "Something went wrong")}</h1>
      <p className="text-[19px] text-ink/70">
        {t("Det du har läst och dina inspelningar finns kvar. Försök igen eller ladda om sidan.", "Your progress and recordings are safe. Try again, or reload the page.")}
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <button onClick={reset} className="btn-primary">
          {t("Försök igen", "Try again")}
        </button>
        <button onClick={() => location.reload()} className="btn-quiet">
          {t("Ladda om", "Reload")}
        </button>
      </div>
    </main>
  );
}
