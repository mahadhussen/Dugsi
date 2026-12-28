// What the browser tab says, page by page. The pages are built once, in
// Swedish; components/AppServices puts the English one in for whoever reads English.

import type { AppLang } from "./i18n";

const TITLES = {
  "/": ["Dugsi, läs och lär dig Koranen", "Dugsi, read and learn the Quran"],
  "/quran": ["Läs Koranen | Dugsi", "Read the Quran | Dugsi"],
  "/listen": ["Läs Koranen | Dugsi", "Read the Quran | Dugsi"], // only sends on to /quran
  "/surahs": ["Koranen, alla suror | Dugsi", "The Quran, all surahs | Dugsi"],
  "/prayer": ["Bönetider i Göteborg | Dugsi", "Prayer times in Gothenburg | Dugsi"],
  "/dua": ["Duor och adhkar med ljud | Dugsi", "Duas and adhkar with sound | Dugsi"],
  "/progress": ["Framsteg | Dugsi", "Progress | Dugsi"],
  "/settings": ["Inställningar | Dugsi", "Settings | Dugsi"],
  "/about": ["Om Dugsi, källor och licenser", "About Dugsi, sources and licences"],
} as const satisfies Record<string, readonly [string, string]>;

export type TitledPath = keyof typeof TITLES;
const NOT_FOUND = ["Sidan finns inte | Dugsi", "Page not found | Dugsi"] as const;

export const titleOf = (path: TitledPath): string => TITLES[path][0];

/** For an address as the browser has it, with or without a slash at the end. */
export function tabTitle(pathname: string, lang: AppLang): string {
  const path = pathname.replace(/(.)\/$/, "$1");
  return (TITLES[path as TitledPath] ?? NOT_FOUND)[lang === "en" ? 1 : 0];
}
