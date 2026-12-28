"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT, type T } from "@/lib/i18n";
import { Icon, type IconName } from "./Icon";

/** The four places of the app. A page that belongs under one keeps it lit. */
const places = (t: T): { href: string; label: string; icon: IconName; also: string[] }[] => [
  { href: "/", label: t("Hem", "Home"), icon: "home", also: ["/settings", "/progress", "/about"] },
  { href: "/surahs", label: t("Koranen", "Quran"), icon: "book", also: ["/quran", "/listen"] },
  { href: "/dua", label: "Dua", icon: "hands", also: [] },
  { href: "/prayer", label: t("Bön", "Prayer"), icon: "clock", also: [] },
];

function usePlaces() {
  const t = useT();
  const pathname = usePathname();
  return places(t).map((p) => ({ ...p, on: p.href === "/" ? pathname === "/" || p.also.some((a) => pathname.startsWith(a)) : [p.href, ...p.also].some((a) => pathname.startsWith(a)) }));
}

/** Along the foot of a phone. Not while the book is open: the page needs the
 *  room, and the arrow at the top leads back to the list of surahs. */
export default function BottomNav() {
  const t = useT();
  const all = usePlaces();
  const reading = usePathname().startsWith("/quran");
  if (reading) return null;
  return (
    <nav aria-label={t("Appens delar", "Main")} className="main-tabs fixed inset-x-0 bottom-0 z-40 border-t border-ink/10 bg-shell pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="grid grid-cols-4">
        {all.map((p) => (
          <li key={p.href}>
            <Link href={p.href} aria-current={p.on ? "page" : undefined} className={`press flex h-[74px] flex-col items-center justify-center gap-[3px] text-sm ${p.on ? "font-semibold text-emerald-bright" : "text-ink/70"}`}>
              <Icon name={p.icon} />
              {p.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** The same four, at the right end of the bar on a wide screen. */
export function BarPlaces() {
  const t = useT();
  return (
    <nav aria-label={t("Appens delar", "Main")} className="hidden shrink-0 lg:block">
      <ul className="flex gap-1.5">
        {usePlaces().map((p) => (
          <li key={p.href}>
            <Link href={p.href} aria-current={p.on ? "page" : undefined} className={`press flex min-h-[52px] items-center gap-2.5 rounded-xl px-4 text-lg xl:px-5 ${p.on ? "bg-paper-deep font-semibold text-emerald-bright" : "text-ink/70 hover:text-ink"}`}>
              <Icon name={p.icon} />
              {p.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
