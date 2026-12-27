// What is on the dua page right now, as one small object that lives in the
// address: a view can be shared, bookmarked, and stepped back from.

import { DUAS, TOPICS, chapterOf, getDua, textOf, type Dua } from "./index";
import { getMoment, isMomentId, type MomentId } from "./moments";
import { searchDuas } from "./search";

export type Scope =
  | { kind: "now" }
  | { kind: "moment"; id: MomentId }
  | { kind: "topic"; id: string }
  | { kind: "saved" }
  | { kind: "all" }
  | { kind: "one"; id: number };

export interface DuaFilter {
  scope: Scope;
  q: string;
  short: boolean;
  quran: boolean;
}

/** Letters, not signs: about two lines on a phone. */
export const SHORT_LETTERS = 70;
const letters = (s: string) => s.replace(/[^\u0621-\u064a\u0671]/g, "").length;

export function readFilter(params: URLSearchParams): DuaFilter {
  const m = params.get("m");
  const t = params.get("t");
  const d = Number(params.get("d"));
  const scope: Scope = isMomentId(m)
    ? { kind: "moment", id: m }
    : t && TOPICS.some((x) => x.id === t)
      ? { kind: "topic", id: t }
      : getDua(d)
        ? { kind: "one", id: d }
        : params.has("saved")
          ? { kind: "saved" }
          : params.has("all")
            ? { kind: "all" }
            : { kind: "now" };
  return { scope, q: params.get("q") ?? "", short: params.has("short"), quran: params.has("quran") };
}

export function writeFilter(f: DuaFilter): string {
  const p = new URLSearchParams();
  const { scope } = f;
  if (scope.kind === "moment") p.set("m", scope.id);
  else if (scope.kind === "topic") p.set("t", scope.id);
  else if (scope.kind === "one") p.set("d", String(scope.id));
  else if (scope.kind === "saved" || scope.kind === "all") p.set(scope.kind, "1");
  if (f.q) p.set("q", f.q);
  if (f.short) p.set("short", "1");
  if (f.quran) p.set("quran", "1");
  return p.toString();
}

/** The duas a filter leaves, in the order they are said or in the book. A
 *  search always looks through every dua, whatever was open before. */
export function applyFilter(f: DuaFilter, now: MomentId, saved: number[]): Dua[] {
  const moment = f.scope.kind === "moment" ? f.scope.id : f.scope.kind === "now" ? now : null;
  let list: Dua[];
  if (f.q.trim()) list = searchDuas(f.q);
  else if (moment) list = getMoment(moment).ids.map((id) => getDua(id)!);
  else if (f.scope.kind === "topic") {
    const topic = f.scope.id;
    list = DUAS.filter((d) => chapterOf(d).topic === topic);
  } else if (f.scope.kind === "saved") list = saved.map((id) => getDua(id)!).filter(Boolean);
  else if (f.scope.kind === "one") list = [getDua(f.scope.id)!];
  else list = DUAS;
  const evening = !f.q.trim() && !!moment && !!getMoment(moment).evening;
  return list.filter((d) => (!f.short || (d.kind === "say" && letters(textOf(d, evening).ar) <= SHORT_LETTERS)) && (!f.quran || !!d.quran));
}
