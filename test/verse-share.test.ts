import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SURAHS } from "../lib/quran";
import { fatiha } from "../lib/quran/fatiha";
import { TRANSLATIONS } from "../lib/quran/translations";
import VERSIONS from "../lib/quran/translations/versions.json";
import { arabicNumber, copyText, loadVerse, nextVerse, previousVerse, tafsirUrl, verseReference } from "../lib/quran/verse-text";
import { layoutImage, PALETTE, TEXT_WIDTH, wrapText, type Measure } from "../lib/quran/verse-image";

/** The Arabic exactly as the source files have it. */
const source = (surah: number): string[] =>
  surah === 1
    ? fatiha.ayat.map((a) => a.words.map((w) => w.uthmani).join(" "))
    : (JSON.parse(readFileSync(`lib/quran/data/${surah}.json`, "utf8")) as { verses: { text: string }[] }).verses.map((v) => v.text);

// Roughly a real face: every character half as wide as the type is high.
const measure: Measure = (text, font) => text.length * Number(/(\d+)px/.exec(font)![1]) * 0.5;
const joined = (p: string[][]) => p.map((lines) => lines.join(" ")).join("\n");

async function everyVerse(lang: "en" | "sv" | "so", check: (c: Awaited<ReturnType<typeof loadVerse>>, arabic: string) => void) {
  let n = 0;
  for (const s of SURAHS) {
    const arabic = source(s.id);
    for (let v = 1; v <= s.ayahCount; v++, n++) check(await loadVerse(s.id, v, lang), arabic[v - 1]);
  }
  assert.equal(n, 6236);
}

test("copied text carries the Arabic character for character, all 6236 verses", async () => {
  await everyVerse("en", (c, arabic) => {
    const text = copyText(c);
    assert.ok(text.startsWith(`${arabic}\n\n`), `${c.surah}:${c.verse}`);
    assert.ok(text.includes(c.translation) && c.translation, `${c.surah}:${c.verse}`);
    assert.ok(text.includes(verseReference(c.surah, c.verse)));
  });
});

test("source and version follow Swedish and Somali, with the notes unchanged", async () => {
  for (const lang of ["sv", "so"] as const) {
    let surah = 0;
    let rows: [string, string?][] = [];
    await everyVerse(lang, (c) => {
      if (c.surah !== surah) rows = JSON.parse(readFileSync(`lib/quran/translations/${lang}/${(surah = c.surah)}.json`, "utf8"));
      const [translation, notes] = rows[c.verse - 1];
      assert.equal(c.translation, translation);
      assert.equal(c.notes, notes);
      const text = copyText(c);
      assert.ok(text.includes(translation) && (!notes || text.includes(notes)));
      assert.match(text, /QuranEnc\.com, version /);
      assert.ok(text.endsWith(`version ${VERSIONS[lang].version}`));
    });
  }
});

test("the English named as Saheeh International's is theirs, in Al-Fatiha too", async () => {
  const first = await loadVerse(1, 1, "en");
  assert.equal(first.by, "Saheeh International");
  assert.equal(first.translation, "In the name of Allah, the Entirely Merciful, the Especially Merciful.");
  assert.equal((await loadVerse(2, 1, "en")).by, "Saheeh International");
  assert.match((await loadVerse(1, 1, "sv")).by, /QuranEnc\.com/);
});

test("line breaking loses and changes nothing, in any verse or language", async () => {
  for (const { id: lang } of TRANSLATIONS)
    await everyVerse(lang, (c, arabic) => {
      for (const width of [TEXT_WIDTH, 300]) {
        const lines = wrapText(c.arabic, width, (l) => measure(l, "56px q"));
        assert.equal(joined(lines), arabic, `${c.surah}:${c.verse}`);
        assert.equal(joined(wrapText(c.translation, width, (l) => measure(l, "40px u"))), c.translation);
        if (c.notes) assert.equal(joined(wrapText(c.notes, width, (l) => measure(l, "30px u"))), c.notes);
      }
    });
});

test("lines break at spaces only, and a long word stands alone", () => {
  const thin = "a\u2009b";
  assert.deepEqual(wrapText(`${thin} cccccccccc d`, 3, (l) => l.length), [[thin, "cccccccccc", "d"]]);
  assert.deepEqual(wrapText("a b\n\nc", 99, (l) => l.length), [["a b"], [""], ["c"]]);
});

test("the picture holds the whole of every verse, inside its width and a canvas's height", async () => {
  for (const { id: lang } of TRANSLATIONS)
    await everyVerse(lang, (c) => {
      const number = arabicNumber(c.verse);
      const { runs, height } = layoutImage(
        { arabic: c.arabic, number, translation: { text: c.translation, notes: c.notes, by: c.by }, reference: verseReference(c.surah, c.verse) },
        { quran: "q", ui: "u" },
        measure,
      );
      const of = (part: string) => runs.filter((r) => r.part === part).map((r) => r.text);
      assert.equal(of("arabic").join(" "), `${c.arabic} ${number}`);
      assert.equal(of("translation").join(" "), c.translation.replaceAll("\n", " "));
      for (const r of runs) assert.ok(measure(r.text, r.font) <= TEXT_WIDTH, `${c.surah}:${c.verse} ${lang} ${r.text}`);
      // iPhones draw no canvas above 16.7 million pixels.
      assert.ok(height * 1080 < 16_700_000, `${c.surah}:${c.verse} ${lang} is ${height}`);
    });
});

test("the verse number never stands alone under a line of several words", () => {
  const { runs } = layoutImage({ arabic: "aaaaaaaaaaaaaaaaaaaaaaaa bb", number: "1", reference: "x" }, { quran: "q", ui: "u" }, (t) => t.length * 36);
  assert.deepEqual(
    runs.filter((r) => r.part === "arabic").map((r) => r.text),
    ["aaaaaaaaaaaaaaaaaaaaaaaa", "bb 1"],
  );
});

test("next and previous cross from surah to surah and stop at the ends", () => {
  assert.deepEqual(nextVerse({ surah: 1, verse: 7 }), { surah: 2, verse: 1 });
  assert.deepEqual(previousVerse({ surah: 2, verse: 1 }), { surah: 1, verse: 7 });
  assert.equal(nextVerse({ surah: 114, verse: 6 }), null);
  assert.equal(previousVerse({ surah: 1, verse: 1 }), null);
  assert.equal(tafsirUrl(67, 2), "https://quran.com/67:2/tafsirs/en-tafisr-ibn-kathir");
});

test("the colours of the picture can be read, light and dark", () => {
  const lum = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  for (const p of Object.values(PALETTE))
    for (const c of [p.ink, p.soft, p.gold]) {
      const [hi, lo] = [lum(c), lum(p.back)].sort((a, b) => b - a);
      assert.ok((hi + 0.05) / (lo + 0.05) >= 4.5, c);
    }
});
