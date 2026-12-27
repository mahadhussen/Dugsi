"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogoMark } from "./Logo";

const TABS = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/quran", label: "Quran", icon: "book" },
  { href: "/dua", label: "Dua", icon: "hands" },
  { href: "/prayer", label: "Prayer", icon: "clock" },
  { href: "/progress", label: "Progress", icon: "star" },
] as const;

const PATHS = {
  home: <path d="M12 3 2 12h3v9h5v-6h4v6h5v-9h3L12 3z" />,
  book: <path d="M11 6.700C9 5.300 6.200 4.700 2 4.700v13.600c4.200 0 7 .600 9 2V6.700zm2 0c2-1.400 4.800-2 9-2v13.600c-4.200 0-7 .600-9 2V6.700z" />,
  star: <path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1L12 2z" />,
  clock: <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 10V6h-2v8h6v-2h-4z" />,
  mic: <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zm-7 9a7 7 0 0 0 6 6.92V21H8v2h8v-2h-3v-2.08A7 7 0 0 0 19 12h-2a5 5 0 0 1-10 0H5z" />,
  play: <path d="M8 5v14l11-7z" />,
  back: <path d="M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20v-2z" />,
  gear: <path d="M19.4 13a7.6 7.6 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.7 7.7 0 0 0-1.7-1L15 3h-4l-.4 2.7a7.7 7.7 0 0 0-1.7 1l-2.5-1-2 3.5L6.6 11a7.6 7.6 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1a7.7 7.7 0 0 0 1.7 1L11 21h4l.4-2.7a7.7 7.7 0 0 0 1.7-1l2.5 1 2-3.5L19.4 13zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z" />,
  chevron: <path d="M9 6l6 6-6 6-1.4-1.4L12.2 12 7.6 7.4 9 6z" />,
  pause: <path d="M6 5h4v14H6V5zm8 0h4v14h-4V5z" />,
  nextTrack: <path d="M16 6h2v12h-2V6zM6 6l8.5 6L6 18V6z" />,
  prevTrack: <path d="M6 6h2v12H6V6zm3.5 6 8.5 6V6l-8.5 6z" />,
  repeat: <path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z" />,
  close: <path d="M18.3 5.7 16.9 4.3 12 9.2 7.1 4.3 5.7 5.7l4.9 4.9-4.9 4.9 1.4 1.4 4.9-4.9 4.9 4.9 1.4-1.4-4.9-4.9 4.9-4.9z" />,
  check: <path d="M9.5 18.2 3.8 12.5l1.6-1.6 4.1 4.1 9.1-9.1 1.6 1.6L9.5 18.2z" />,
  search: <path d="M10.5 3a7.5 7.5 0 1 0 4.6 13.4l4.5 4.5 1.4-1.4-4.5-4.5A7.5 7.5 0 0 0 10.5 3zm0 2a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11z" />,
  share: <path d="M12 2 7 7l1.4 1.4L11 5.8V15h2V5.8l2.6 2.6L17 7l-5-5zM5 11h3v2H6v7h12v-7h-2v-2h4v11H4V11h1z" />,
  hands: <path d="M3.700 7.200a.85.85 0 0 1 1.700 0V11h.500V4.700a.85.85 0 0 1 1.700 0V11h.500V3.900a.85.85 0 0 1 1.700 0V11h.500V6a.7.7 0 0 1 1.400 0v11.500c0 .700-.100 1.300-.400 1.900V22H6.900v-2.300l-3-3.300-2.700-4.700a.95.95 0 0 1 1.600-1l.9 1.200V7.200zM20.3 7.2a0.85 0.85 0 0 0 -1.7 0V11h-0.5V4.7a0.85 0.85 0 0 0 -1.7 0V11h-0.5V3.9a0.85 0.85 0 0 0 -1.7 0V11h-0.5V6a0.7 0.7 0 0 0 -1.4 0v11.5c-0 0.7 0.1 1.3 0.4 1.9V22H17.1v-2.3l3 -3.3l2.7 -4.7a0.95 0.95 0 0 0 -1.6 -1l-0.9 1.2V7.2z" />,
  sun: <path d="M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM11 1h2v4h-2V1zm0 18h2v4h-2v-4zM1 11h4v2H1v-2zm18 0h4v2h-4v-2zM3.500 4.900l1.400-1.400 2.900 2.900-1.400 1.400-2.900-2.900zm12.700 12.700 1.400-1.400 2.900 2.900-1.400 1.400-2.900-2.900zM19.100 3.500l1.400 1.400-2.900 2.900-1.400-1.400 2.900-2.900zM6.400 16.200l1.400 1.400-2.900 2.900-1.400-1.400 2.900-2.900z" />,
  moon: <path d="M20.500 14.300A8.800 8.800 0 0 1 9.700 3.500a.6.6 0 0 0-.8-.7 9.800 9.800 0 1 0 12.300 12.300.6.6 0 0 0-.7-.8z" />,
  mosque: <path d="M12 2.500c-1.900 2-5.200 3.700-5.200 6.600 0 .7.200 1.300.5 1.900h9.400c.3-.6.5-1.200.5-1.900 0-2.900-3.300-4.600-5.200-6.600zM2 8l1.500-2.500L5 8v13H2V8zm17 0 1.500-2.500L22 8v13h-3V8zM6 12.500h12V21h-4v-3a2 2 0 1 0-4 0v3H6v-8.500z" />,
  bowl: <path d="M3 11h18a9 9 0 0 1-5.500 8.300V21h-7v-1.700A9 9 0 0 1 3 11zm5-8h2c0 2-1.500 2.300-1.500 4H6.500C6.500 5 8 4.700 8 3zm5 0h2c0 2-1.500 2.300-1.500 4h-2c0-2 1.500-2.300 1.500-4z" />,
  plane: <path d="M21.500 15.500v-2L13.500 8.500V3.800a1.500 1.500 0 0 0-3 0v4.700l-8 5v2l8-2.500v4.800L8.300 19.500V21l3.700-1 3.700 1v-1.500l-2.200-1.700V13l8 2.500z" />,
  heart: <path d="M12 21 4.200 13.300a5.300 5.300 0 0 1 7.500-7.500l.3.300.3-.3a5.300 5.300 0 0 1 7.500 7.500L12 21z" />,
  plus: <path d="M9.500 3h5v6.500H21v5h-6.500V21h-5v-6.500H3v-5h6.500V3z" />,
  family: <path d="M8 4a3 3 0 1 1 0 6 3 3 0 0 1 0-6zm8.500 2a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5zM2 20v-3.500C2 13.500 4.700 12 8 12s6 1.500 6 4.500V20H2zm14 0v-3.500c0-1.200-.3-2.200-.8-3 .4-.1.900-.1 1.300-.1 3 0 5.500 1.300 5.500 3.900V20h-6z" />,
  people: <path d="M4 3h13a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm17 6a2 2 0 0 1 1.500 2v6a2 2 0 0 1-2 2v3l-4-3h-5l2.500-3H17a4 4 0 0 0 4-4V9z" />,
  cloud: <path d="M7 15a4.500 4.500 0 0 1-.4-9A6 6 0 0 1 18 7.500a3.800 3.800 0 0 1 0 7.500H7zm.5 2h2L8 21H6l1.500-4zm4.500 0h2l-1.500 4h-2l1.500-4zm4.500 0h2L17 21h-2l1.500-4z" />,
  kaaba: <path d="M12 2 21 6v12l-9 4-9-4V6l9-4zm-7 7.300v2.200l6 2.600v-2.200L5 9.300zm14 0-6 2.600v2.200l6-2.600V9.300z" />,
  bookmark: <path d="M6 3h12v18l-6-4-6 4V3z" />,
  bookmarkOff: <path d="M17 3H7a1 1 0 0 0-1 1v17l6-4 6 4V4a1 1 0 0 0-1-1zm-1 15.3-4-2.7-4 2.7V5h8v13.3z" />,
};
export type IconName = keyof typeof PATHS;

export function NavIcon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" fillRule="evenodd" clipRule="evenodd" aria-hidden>
      {PATHS[name]}
    </svg>
  );
}

/** The app's only navigation: tabs at the bottom of a phone, a rail down the
 *  side of a wide screen. */
export default function BottomNav() {
  const pathname = usePathname();
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  return (
    <nav
      aria-label="Main"
      className="main-tabs fixed inset-x-0 bottom-0 z-40 border-t-2 border-ink/10 bg-surface pb-[env(safe-area-inset-bottom)] lg:inset-y-0 lg:right-auto lg:w-[var(--rail)] lg:border-r-2 lg:border-t-0 lg:pb-0"
    >
      <Link href="/" aria-label="Dugsi, home" className="hidden justify-center pb-6 pt-5 lg:flex">
        <LogoMark size={48} />
      </Link>
      <ul className="flex items-stretch justify-around lg:flex-col lg:gap-2 lg:px-2">
        {TABS.map((t) => {
          const on = isActive(t.href);
          return (
            <li key={t.href} className="flex-1 lg:flex-none">
              <Link
                href={t.href}
                aria-current={on ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 py-2 text-[13px] font-bold transition-colors lg:rounded-2xl lg:py-3 ${
                  on ? "text-emerald-bright" : "text-ink/70 hover:text-ink"
                }`}
              >
                <span className={`grid h-8 w-14 place-items-center rounded-full transition-colors ${on ? "bg-emerald/15" : ""}`}>
                  <NavIcon name={t.icon} className="h-6 w-6" />
                </span>
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
