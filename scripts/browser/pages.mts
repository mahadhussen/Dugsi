// What each of the 604 pages must say, line by line, from the app's own data:
// the measure scripts/browser/book.py holds the screen against.
import { SURAHS, loadSurah } from "../../lib/quran";
import { PAGE_COUNT, isSegments, loadPages } from "../../lib/quran/layout";

const pages = await loadPages(1, PAGE_COUNT);
const surahs = await Promise.all(Array.from({ length: 114 }, (_, i) => loadSurah(i + 1)));
const out = pages.map((page) =>
  page.map((line) => {
    if (!isSegments(line)) return line[0] === "h" ? [SURAHS[line[1] - 1].nameArabic] : [surahs[0].ayat[0].words.map((w) => w.uthmani).join(" ")];
    return line.flatMap(([s, a, from, to, m]) => [...surahs[s - 1].ayat[a - 1].words.slice(from, to).map((w) => w.uthmani), ...(m ? [`(${a})`] : [])]);
  }),
);
process.stdout.write(JSON.stringify(out));
