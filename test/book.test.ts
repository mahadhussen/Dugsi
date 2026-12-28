import { test } from "node:test";
import assert from "node:assert/strict";
import { arriveAt, openAt, turned, versesOn, type Across } from "../lib/quran/book";
import { PAGE_COUNT, loadPages, pageOf } from "../lib/quran/layout";
import META from "../lib/quran/surahs-meta.json";

for (const across of [1, 2] as Across[]) {
  test(`turning from cover to cover, ${across} at a time, shows every verse once and in order`, async () => {
    const seen: string[] = [];
    let surah = 1;
    let turns = 0;
    for (let page: number | null = 1; page !== null; page = turned(page, across, 1)) {
      const pages = await loadPages(page, Math.min(PAGE_COUNT, page + across - 1));
      for (const v of versesOn(pages)) {
        seen.push(`${v.surah}:${v.verse}`);
        // A verse asked for opens the pages it is on.
        assert.equal(openAt(pageOf(v.surah, v.verse), across), page);
      }
      const at = arriveAt(page, pages, surah);
      assert.ok(versesOn(pages).some((v) => v.surah === at.surah && v.verse === at.verse), `page ${page}`);
      surah = at.surah;
      turns++;
    }
    const all = (META as { id: number; ayahCount: number }[]).flatMap((m) => Array.from({ length: m.ayahCount }, (_, i) => `${m.id}:${i + 1}`));
    assert.deepEqual(seen, all);
    assert.equal(turns, 604 / across);
  });
}

test("turning back lands where turning on left from, and stops at the covers", () => {
  for (const across of [1, 2] as Across[]) {
    assert.equal(turned(1, across, -1), null);
    assert.equal(turned(604, across, 1), null);
    for (let p = 1; p <= PAGE_COUNT; p++) {
      const on = turned(p, across, 1);
      if (on !== null) assert.equal(turned(on, across, -1), openAt(p, across));
    }
  }
});

test("a page with several surahs keeps the one being read", async () => {
  const last = await loadPages(604, 604);
  assert.deepEqual(arriveAt(604, last, 113), { surah: 113, verse: 1 });
  assert.deepEqual(arriveAt(604, last, 111), { surah: 112, verse: 1 });
  assert.deepEqual(arriveAt(50, await loadPages(50, 50), 2), { surah: 3, verse: 1 });
});
