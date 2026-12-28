"use client";

import { useEffect, useRef } from "react";

/** A bottom sheet (a centred dialog on wide screens) with a big title and a
 *  big close button. All the app's pickers and option panels use it. */
export default function Sheet({ title, onClose, children, tall = true, wide = false }: { title: string; onClose: () => void; children: React.ReactNode; tall?: boolean; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);
  // Tab stays inside the sheet: what lies behind it cannot be seen.
  const box = useRef<HTMLDivElement>(null);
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
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onKeyDown={keepIn}
        onClick={(e) => e.stopPropagation()}
        className={`flex w-full ${wide ? "max-w-lg lg:max-w-5xl" : "max-w-lg"} flex-col overflow-hidden rounded-t-3xl border-2 border-ink/10 bg-surface shadow-soft sm:rounded-3xl ${tall ? "h-[90vh] sm:h-[85vh]" : "max-h-[90vh]"}`}
      >
        <div className="flex items-center justify-between gap-2 border-b-2 border-ink/10 px-4 py-3">
          <h2 className="text-xl font-extrabold text-ink">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="icon-btn text-2xl">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
