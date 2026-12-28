"use client";

import { useEffect, useState } from "react";
import { BUILD_VERSION } from "@/lib/version";
import { useT } from "@/lib/i18n";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/**
 * Tells the user when a newer build is live (GitHub Pages caches HTML ~10 min).
 * It never reloads on its own — a surprise reload looks like a crash — it just
 * shows a button the user can tap to refresh past the cache.
 */
export default function UpdateChecker() {
  const t = useT();
  const [pending, setPending] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const check = () => {
      fetch(`${BASE}/version.json?ts=${Date.now()}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((data: { version?: string } | null) => {
          if (!cancelled && data?.version && data.version !== BUILD_VERSION) {
            setPending(data.version);
          }
        })
        .catch(() => {});
    };
    check();
    const id = setInterval(check, 60_000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  if (!pending) return null;

  const update = () => {
    const url = new URL(window.location.href);
    url.searchParams.set("v", pending);
    window.location.replace(url.toString());
  };

  return (
    <div role="status" className="enter fixed inset-x-0 bottom-[var(--dock)] z-50 flex items-center justify-between gap-3 border-t border-ink/10 bg-shell px-[var(--gutter)] py-2">
      <p className="text-ink">{t("En ny version finns", "A new version is available")}</p>
      <button onClick={update} className="btn-primary">
        {t("Uppdatera", "Update")}
      </button>
    </div>
  );
}
