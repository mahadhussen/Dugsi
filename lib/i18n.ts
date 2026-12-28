// The app speaks Swedish, or English for whoever chooses it. Both texts stand
// where they are used, t("Hem", "Home"), so neither can go missing.

import { readSettings, useSettings } from "./settings";

export type AppLang = "sv" | "en";
export type T = (sv: string, en: string) => string;

const SV: T = (sv) => sv;
const EN: T = (_, en) => en;
export const tFor = (lang: AppLang): T => (lang === "en" ? EN : SV);

/** In a component: follows the setting. */
export function useT(): T {
  return tFor(useSettings().lang);
}

/** Outside React (a notification, a file name): the setting as it is now. */
export const t: T = (sv, en) => tFor(readSettings().lang)(sv, en);

/** For dates and numbers. */
export const localeOf = (lang: AppLang): string => (lang === "en" ? "en-GB" : "sv-SE");

/** Quotation marks of the language: ”så” and “so”. */
export const quoted = (lang: AppLang, s: string): string => (lang === "en" ? `“${s}”` : `”${s}”`);
