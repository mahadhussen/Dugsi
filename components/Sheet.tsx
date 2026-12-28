"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n";
import { Icon } from "./Icon";

/** A bottom sheet (a centred dialog on wide screens) with a big title and a
 *  big close button. All the app's pickers and option panels use it. */
export default function Sheet({ title, onClose, children, tall = true, wide = false }: { title: string; onClose: () => void; children: React.ReactNode; tall?: boolean; wide?: boolean }) {
  const t = useT();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);
  // The sheet takes the keyboard's place on the page, and gives it back. What
  // is focused is the sheet itself, so no phone keyboard opens by surprise.
  const box = useRef<HTMLDivElement>(null);
  const [opener] = useState(() => (typeof document === "undefined" ? null : document.activeElement));
  useEffect(() => {
    if (!box.current?.contains(document.activeElement)) box.current?.focus({ preventScroll: true });
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, [opener]);
  // Tab stays inside the sheet: what lies behind it cannot be seen.
  const keepIn = (e: React.KeyboardEvent) => {
    if (e.key !== "Tab" || !box.current) return;
    const all = [...box.current.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea, summary, [tabindex='0']")].filter(
      (el) => !el.matches(":disabled") && el.getClientRects().length > 0,
    );
    const from = document.activeElement;
    const edge = e.shiftKey ? all[0] : all[all.length - 1];
    const outside = !from || !all.includes(from as HTMLElement);
    if (from !== edge && !(outside && e.shiftKey)) return;
    e.preventDefault();
    (e.shiftKey ? all[all.length - 1] : all[0])?.focus();
  };
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 sm:items-center sm:p-4" onClick={onClose}>
      <div
        ref={box}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onKeyDown={keepIn}
        onClick={(e) => e.stopPropagation()}
        className={`sheet-in flex outline-none w-full ${wide ? "max-w-xl lg:max-w-[min(94vw,1800px)]" : "max-w-xl"} flex-col overflow-hidden rounded-t-2xl bg-surface sm:rounded-2xl ${tall ? "h-[92dvh] sm:h-[88dvh]" : "max-h-[92dvh]"}`}
      >
        <div className="flex items-center justify-between gap-2 border-b border-ink/10 py-2 pl-5 pr-2">
          <h2 className="font-serif text-[1.65rem] leading-tight text-ink">{title}</h2>
          <button onClick={onClose} aria-label={t("Stäng", "Close")} className="icon-btn">
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
