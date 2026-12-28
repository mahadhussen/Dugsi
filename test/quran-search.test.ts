import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { before, test } from "node:test";
import { loadSurah, SURAHS } from "../lib/quran";
import { loadIndex } from "../lib/quran/find-index";
import { JUZ, juzOf } from "../lib/quran/juz";
import { matchSurahs, namedVerses, parseGoto, searchVerses, type Hit, type SearchIndex } from "../lib/quran/search";
import { withTranslation } from "../lib/quran/translations";

let en: SearchIndex;
before(async () => {
  en = await loadIndex("en");
});

// The facit for Arabic is the vowel model's text: Tanzil's simple spelling,
// written by another hand than the Uthmani text that is searched.
const simple: { key: string; words: string[] }[] = SURAHS.flatMap((s) =>
  (JSON.parse(readFileSync(`lib/quran/ctc/${s.id}.json`, "utf8")) as string[][]).map((v, i) => ({
    key: `${s.id}:${i + 1}`,
    // as a phone types it: no vowel signs
    words: v
      .join(" ")
      .replace(/[\u0610-\u061a\u0640\u064b-\u065f\u0670\u06d6-\u06ed]/g, "")
      .split(/\s+/)
      .filter(Boolean),
  })),
);
const keyOf = (h: Hit) => `${h.row.surah}:${h.row.ayah}`;
/** The same verses in the book's order, whatever their rank. */
const inBookOrder = (keys: string[]) =>
  keys
    .map((k) => k.split(":").map(Number))
    .sort((a, b) => a[0] - b[0] || a[1] - b[1])
    .map((k) => k.join(":"));
const all = (index: SearchIndex, query: string) => searchVerses(index, query, Infinity);

test("the whole book is in the index", () => {
  assert.equal(en.entries.length, 6236);
  assert.equal(simple.length, 6236);
});

test("the first three words of every verse, in phone spelling, find that verse", () => {
  let asked = 0;
  const missed: string[] = [];
  for (const v of simple) {
    if (v.words.length < 3) continue;
    asked++;
    const query = v.words.slice(0, 3).join(" ");
    if (!all(en, query).hits.some((h) => keyOf(h) === v.key)) missed.push(`${v.key} ${query}`);
  }
  assert.ok(asked > 6000);
  assert.equal(missed.length, 0, `${missed.length} of ${asked} not found:\n${missed.slice(0, 20).join("\n")}`);
});

/** Verses with a word that is `word`, or begins with it, after small joined words. */
const holding = (word: string) =>
  simple
    .filter((v) =>
      v.words.some((w) => {
        const at = w.indexOf(word);
        return at >= 0 && /^[وفبكلسأا]{0,3}$/.test(w.slice(0, at));
      }),
    )
    .map((v) => v.key);

test("one common word: the verses it is written in, counted against the simple text", () => {
  for (const word of ["موسى", "الجنة", "النار", "الكتاب", "السماوات", "الرحمن", "الصلاة"]) {
    const facit = holding(word);
    const found = all(en, word);
    // Matches of the word as written (not only of its bare letters) are those verses exactly.
    assert.deepEqual(inBookOrder(found.hits.filter((h) => h.score >= 6).map(keyOf)), facit, word);
    // Nothing is lost, and the looser matches on top are few (للرحمن, لكتاب).
    // لِلرَّحْمَٰنِ is الرحمن after ل, which takes the article's alif with it.
    const meant = new Set([...facit, ...(word.startsWith("ال") ? holding(`لل${word.slice(2)}`) : [])]);
    const keys = new Set(found.hits.map(keyOf));
    for (const k of facit) assert.ok(keys.has(k), `${word} ${k}`);
    assert.ok(found.total >= facit.length && found.total <= meant.size + 2, `${word}: ${found.total} for ${meant.size}`);
  }
});

test("a word as written comes before one that only shares its bare letters", () => {
  const hits = all(en, "الله").hits;
  assert.equal(keyOf(hits[0]), "1:1");
  const scores = hits.map((h) => h.score);
  assert.deepEqual(scores, [...scores].sort((a, b) => b - a));
});

test("the mark stands on the words typed, in the text as shown", async () => {
  const hit = all(en, "الرحمن الرحيم").hits[0];
  assert.equal(keyOf(hit), "1:1");
  assert.deepEqual(hit.arabic.map((r) => hit.row.arabic.slice(...r)), ["ٱلرَّحْمَٰنِ ٱلرَّحِيمِ"]);
  // يا قوم is one written word
  const joined = all(en, "يا قوم").hits[0];
  assert.match(joined.row.arabic.slice(...joined.arabic[0]), /^يَٰقَو/);
});

test("the text of a hit is the source's own, unchanged", async () => {
  for (const [lang, query] of [["en", "patience"], ["sv", "tålamod"], ["so", "samir"]] as const) {
    const hits = searchVerses(await loadIndex(lang), query, 10).hits;
    assert.ok(hits.length > 0, lang);
    for (const h of hits) {
      const surah = await withTranslation(await loadSurah(h.row.surah), lang);
      const ayah = surah.ayat[h.row.ayah - 1];
      assert.equal(h.row.arabic, ayah.words.map((w) => w.uthmani).join(" "), keyOf(h));
      assert.equal(h.row.translation, ayah.translation);
      assert.equal(h.row.notes, ayah.notes);
    }
  }
});

/** Verses of a translation with a word that begins so, read straight from the source. */
function translated(lang: "sv" | "so", word: string): string[] {
  const begins = new RegExp(`(?<![\\p{L}\\p{N}'’])${word}`, "iu");
  return SURAHS.flatMap((s) =>
    (JSON.parse(readFileSync(`lib/quran/translations/${lang}/${s.id}.json`, "utf8")) as [string][]).flatMap(([text], i) =>
      begins.test(text) ? [`${s.id}:${i + 1}`] : [],
    ),
  );
}

for (const [lang, word] of [["sv", "tålamod"], ["so", "samir"]] as const) {
  test(`${lang}: ${word} finds every verse that says it`, async () => {
    const facit = translated(lang, word);
    assert.ok(facit.length > 5, `${facit.length}`);
    const found = all(await loadIndex(lang), word);
    const inText = found.hits.filter((h) => h.translation.length > 0);
    assert.deepEqual(inBookOrder(inText.map(keyOf)), facit);
    for (const h of inText) assert.match(h.row.translation.slice(...h.translation[0]).toLowerCase(), new RegExp(`^${word}`));
  });
}

test("å, ä and ö count when typed, and are forgiven when left out", async () => {
  const sv = await loadIndex("sv");
  const dotted = all(sv, "förlåtelse").total;
  assert.ok(dotted > 0);
  assert.ok(all(sv, "forlatelse").total >= dotted);
  // "så" (so) is not "sa" (said)
  for (const h of searchVerses(sv, "så att", 20).hits) assert.match(h.row.translation.toLowerCase(), /så/);
});

test("English: a word must begin what was typed, and a phrase comes before loose words", () => {
  const hits = all(en, "straight path").hits;
  assert.ok(hits[0].score >= 5);
  assert.equal(hits[0].row.translation.slice(...hits[0].translation[0]).toLowerCase(), "straight path");
  assert.equal(all(en, "atience").total, 0);
});

test("Latin letters for the Arabic find it in the transliteration", () => {
  for (const [query, verse] of [["alhamdulillahi rabbi", "1:2"], ["bismillah", "1:1"], ["qul huwa allahu ahad", "112:1"], ["ar-rahman", "1:1"]])
    assert.ok(all(en, query).hits.some((h) => keyOf(h) === verse && h.translit.length > 0), query);
});

test("nothing to find gives nothing", () => {
  for (const query of ["", " ", "a", "ا", "zzzzqq", "زززز", "!!!"]) assert.equal(all(en, query).total, 0, query);
});

test("places named by number", () => {
  const places = (q: string) => parseGoto(q).map((g) => (g.type === "page" ? `page ${g.page}` : g.type === "juz" ? `juz ${g.juz}` : `${g.type} ${g.surah}:${g.ayah}`));
  for (const q of ["67:5", "67 5", " 67 : 5 ", "67.5", "٦٧:٥", "surah 67 verse 5", "67:5-10", "al-mulk 5–10", "al-mulk 5", "Al Mulk 5", "mulk:5", "الملك 5"])
    assert.deepEqual(places(q), ["verse 67:5"], q);
  assert.deepEqual(places("2 255"), ["verse 2:255"]);
  for (const q of ["page 440", "p 440", "p440", "sida 440", "Page 440"]) assert.deepEqual(places(q), ["page 440"], q);
  for (const q of ["juz 30", "para 30", "Juz30"]) assert.deepEqual(places(q), ["juz 30"], q);
  assert.deepEqual(places("67"), ["surah 67:1", "page 67"]);
  assert.deepEqual(places("30"), ["surah 30:1", "page 30", "juz 30"]);
  assert.deepEqual(places("604"), ["page 604"]);
  for (const q of ["0", "115:1", "1:8", "2:287", "page 700", "page 0", "juz 31", "juz 0", "605", "al-mulk 31", "al 5", "patience", "", "page", "1:2:3"])
    assert.deepEqual(places(q), [], q);
});

test("surahs by name, however the sounds are spelled", () => {
  for (const [query, id] of [["al-baqarah", 2], ["baqara", 2], ["bakara", 2], ["mulk", 67], ["yaseen", 36], ["ar-rahman", 55], ["imran", 3], ["الملك", 67], ["سورة الكهف", 18], ["67", 67]] as const)
    assert.equal(matchSurahs(query)[0]?.id, id, query);
  assert.deepEqual(matchSurahs("patience"), []);
});

test("the two verses known by name", () => {
  for (const q of ["Ayat al-Kursi", "ayatul kursi", "kursi", "آية الكرسي"]) assert.deepEqual(namedVerses(q).map((n) => `${n.surah}:${n.ayah}`), ["2:255"], q);
  for (const q of ["ayat an-nur", "light verse", "آية النور"]) assert.deepEqual(namedVerses(q).map((n) => `${n.surah}:${n.ayah}`), ["24:35"], q);
  for (const q of ["ayat", "nur", "patience", ""]) assert.deepEqual(namedVerses(q), [], q);
});

// The lines of QuranData.Juz as they stand in Tanzil's metadata file (CC BY 3.0),
// its closing [115, 1] left out.
const TANZIL_JUZ = `
  [1, 1], 	[2, 142], 	[2, 253], 	[3, 93], 	[4, 24],
  [4, 148], 	[5, 82], 	[6, 111], 	[7, 88], 	[8, 41],
  [9, 93], 	[11, 6], 	[12, 53], 	[15, 1], 	[17, 1],
  [18, 75], 	[21, 1], 	[23, 1], 	[25, 21], 	[27, 56],
  [29, 46], 	[33, 31], 	[36, 28], 	[39, 32], 	[41, 47],
  [46, 1], 	[51, 31], 	[58, 1], 	[67, 1], 	[78, 1],
`;

test("the 30 juz are those of Tanzil's metadata", () => {
  const facit = [...TANZIL_JUZ.matchAll(/\[(\d+), (\d+)\]/g)].map((m) => [Number(m[1]), Number(m[2])]);
  assert.equal(JUZ.length, 30);
  assert.deepEqual(JUZ.map((j) => [...j]), facit);
  assert.equal(juzOf(1, 1), 1);
  assert.equal(juzOf(2, 141), 1);
  assert.equal(juzOf(2, 142), 2);
  assert.equal(juzOf(77, 50), 29);
  assert.equal(juzOf(114, 6), 30);
});

test("a search takes under 50 ms", () => {
  for (const q of ["الرحمن", "من", "الحمد لله رب العالمين", "patience", "in the name", "alhamdulillah", "the", "زززز"]) {
    // the middle of five runs: one collection of rubbish is not the search
    const runs = Array.from({ length: 5 }, () => {
      const t = performance.now();
      searchVerses(en, q);
      return performance.now() - t;
    }).sort((a, b) => a - b);
    assert.ok(runs[2] < 50, `${q}: ${runs.map((r) => r.toFixed(1)).join(", ")} ms`);
  }
});
