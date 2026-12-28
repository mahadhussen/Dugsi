"use client";

import Link from "next/link";
import { BarPlaces } from "./BottomNav";
import { Icon } from "./Icon";

/**
 * The one bar at the top of every page: a way back or the app's name, the
 * title, this page's own controls and, on a wide screen, the four places.
 */
export default function PageHeader({
  title,
  sub,
  back,
  right,
  phone = true,
}: {
  title?: React.ReactNode;
  sub?: React.ReactNode;
  back?: { href: string; label: string };
  right?: React.ReactNode;
  /** Off where the page has its own opening on a phone (the sky). */
  phone?: boolean;
}) {
  return (
    <header className={`page-header sticky top-0 z-30 bg-shell lg:border-b lg:border-ink/10 ${phone ? "" : "hidden lg:block"}`}>
      <div className="flex min-h-[64px] items-center gap-2 px-[var(--gutter)] py-1.5 lg:min-h-[76px] lg:gap-3">
        {back ? (
          <Link href={back.href} aria-label={back.label} className="icon-btn -ml-3">
            <Icon name="back" />
          </Link>
        ) : null}
        <div className="min-w-0 flex-1 leading-tight">
          {title ? <h1 className="truncate font-serif text-[1.75rem] leading-tight text-ink lg:text-[2.1rem]">{title}</h1> : <p className="font-serif text-[2.1rem] leading-none text-emerald-bright">Dugsi</p>}
          {sub ? <div className="truncate text-sm text-ink/70">{sub}</div> : null}
        </div>
        {right}
        <BarPlaces />
      </div>
    </header>
  );
}
