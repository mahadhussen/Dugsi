import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { readFileSync } from "node:fs";
import { SURAHS, loadSurah } from "../lib/quran";
import { TRANSLATIONS, translationOf, withTranslation, type Meaning } from "../lib/quran/translations";
import VERSIONS from "../lib/quran/translations/versions.json";

// The publisher allows the text to be shown only unchanged, so every byte is
// locked. Only scripts/build-translations.py may change it, to a newer version.
const LOCKED: Record<string, string> = {
  sv: "a4b12cc04893b089d62e67f0a2300b7a811b533939a1c806d324a59d9ac2d8ec",
  so: "d68c629f6be66e7aa3ed99a17afc7863a5cb9f1b12fa15911c9181d6f3520fe4",
};
const file = (lang: string, n: number) => readFileSync(`lib/quran/translations/${lang}/${n}.json`, "utf8");

for (const lang of ["sv", "so"] as const) {
  test(`${lang}: every verse is there, and the text is as published`, () => {
    const hash = crypto.createHash("sha256");
    for (const s of SURAHS) {
      const raw = file(lang, s.id);
      hash.update(raw);
      const rows = JSON.parse(raw) as Meaning[];
      assert.equal(rows.length, s.ayahCount, `surah ${s.id}`);
      for (const [text] of rows) assert.ok(text.trim(), `surah ${s.id}`);
    }
    assert.equal(hash.digest("hex"), LOCKED[lang]);
  });
}

test("en: every verse, Al-Fatiha too, is word for word what Tanzil distributes", async () => {
  const lines: string[] = [];
  for (const s of SURAHS) for (const a of (await loadSurah(s.id)).ayat) lines.push(a.translation!);
  assert.equal(lines.length, 6236);
  // sha256 of the verses of https://tanzil.net/trans/en.sahih (April 24, 2011), one a line
  assert.equal(crypto.createHash("sha256").update(lines.join("\n")).digest("hex"), "36f7882553c029d4528488e844113bbf23954567127e5a734f014ab56306e01f");
});

test("a surah is shown in the chosen language, with the Arabic untouched", async () => {
  const mulk = await loadSurah(67);
  const sv = await withTranslation(mulk, "sv");
  assert.match(sv.ayat[0].translation!, /^Upphöjd är han/);
  assert.equal(sv.ayat[0].words, mulk.ayat[0].words);
  assert.match((await withTranslation(await loadSurah(1), "so")).ayat[0].translation!, /^Waxaan Ku billaabi Magaca Alle/);
  assert.equal(await withTranslation(mulk, "en"), mulk);
  // the translator's notes follow their verse
  assert.match((await withTranslation(await loadSurah(2), "so")).ayat[254].notes!, /^\[1\] Kursiga/);
});

test("publisher and version are named, in the app and in THIRD_PARTY.md", () => {
  const third = readFileSync("THIRD_PARTY.md", "utf8");
  for (const lang of ["sv", "so"] as const) {
    assert.match(translationOf(lang).by, /QuranEnc\.com/);
    assert.ok(translationOf(lang).by.includes(VERSIONS[lang].version));
    assert.ok(third.includes(`\`${VERSIONS[lang].key}\`, version ${VERSIONS[lang].version}`), lang);
  }
  assert.equal(new Set(TRANSLATIONS.map((t) => t.id)).size, 3);
});
