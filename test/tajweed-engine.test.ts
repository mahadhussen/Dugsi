import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { rulesFor, wordMadd, UNCOLOURED, type RuleTable } from "../lib/tajweed/table";
import { RULES, PRIORITY, primaryRuleColor } from "../lib/tajweed/rules";
import { loadSurah } from "../lib/quran";
import type { Surah, Word } from "../lib/quran/types";
import { GROUPS } from "../components/Legend";

const root = path.join(__dirname, "..", "lib", "quran");
const table = (s: number): RuleTable => JSON.parse(fs.readFileSync(path.join(root, "rules", `${s}.json`), "utf8"));

const loaded = new Map<number, Promise<Surah>>();
/** The word at "surah:verse:word" as the app loads it. */
async function at(ref: string): Promise<Word> {
  const [s, v, w] = ref.split(":").map(Number);
  if (!loaded.has(s)) loaded.set(s, loadSurah(s));
  return (await loaded.get(s)!).ayat[v - 1].words[w - 1];
}
const rules = async (ref: string) => (await at(ref)).rules ?? [];

test("the name Allah is lām al-jalālah, not a sun or moon letter", async () => {
  for (const ref of ["1:1:2", "1:2:2", "2:7:2"]) {
    const r = await rules(ref);
    assert.ok(r.includes("lam_jalalah"), ref);
    assert.ok(!r.includes("sun_letter") && !r.includes("moon_letter"), ref);
  }
});

test("the al- article is sun or moon letter", async () => {
  assert.ok((await rules("1:1:3")).includes("sun_letter")); // ar-Raḥmān
  assert.ok((await rules("1:2:1")).includes("moon_letter")); // al-Ḥamd
  assert.ok((await rules("103:1:1")).includes("moon_letter")); // wa-l-ʿaṣr
});

test("1:7:2 ٱلَّذِينَ is not a sun letter (its lām is its own)", async () => {
  assert.ok(!(await rules("1:7:2")).includes("sun_letter"));
  assert.ok(!(await rules("2:3:1")).includes("sun_letter"));
});

test("77:31:6 ٱللَّهَبِ (the flame) is not the lām of Allah", async () => {
  assert.equal((await at("77:31:6")).uthmani.includes("هَب"), true);
  assert.ok(!(await rules("77:31:6")).includes("lam_jalalah"));
});

test("2:21:1 يَٰٓأَيُّهَا is madd munfaṣil, not the six-count lāzim", async () => {
  const w = await at("2:21:1");
  assert.ok(w.rules!.includes("madd_munfasil"));
  assert.ok(!w.rules!.includes("madd_lazim"));
  assert.equal(w.madd, undefined);
});

test("madd lāzim: the opening letters of 2:1 and aḍ-ḍāllīn in 1:7", async () => {
  for (const ref of ["2:1:1", "1:7:9"]) {
    const w = await at(ref);
    assert.ok(w.rules!.includes("madd_lazim"), ref);
    assert.equal(w.madd, "lazim", ref);
  }
});

test("shaddah is read off the text, and leen is gone", async () => {
  assert.ok((await rules("1:2:3")).includes("shaddah")); // rabbi
  assert.deepEqual(await rules("1:5:2"), []); // naʿbudu
  assert.deepEqual(await rules("1:4:2"), []); // yawmi: a leen only if one stops
  assert.ok(!("leen" in RULES));
});

test("what is not a rule to recite is never coloured", () => {
  assert.deepEqual(rulesFor(["hamzat_wasl", "silent", "madd_natural"], "ا"), []);
  assert.deepEqual(rulesFor(["madd_natural"], "ا", { natural: true }), ["madd_natural"]);
  assert.equal(wordMadd(["madd_muttasil"]), undefined);
});

test("madd natural is coloured in Al-Fatiha only", async () => {
  assert.ok((await rules("1:4:1")).includes("madd_natural"));
  for (const id of [2, 36, 114]) {
    const s = await loadSurah(id);
    assert.ok(s.ayat.every((a) => a.words.every((w) => !w.rules!.includes("madd_natural"))), `surah ${id}`);
  }
});

test("Al-Fatiha follows the table, with tafkheem by hand on top", async () => {
  const s = await loadSurah(1);
  const listed = table(1);
  const heavy: string[] = [];
  s.ayat.forEach((a, v) => {
    const byWord = new Map(listed[v]);
    a.words.forEach((w, i) => {
      if (w.rules!.includes("tafkheem")) heavy.push(`${a.number}:${i + 1}`);
      assert.deepEqual(
        w.rules!.filter((r) => r !== "tafkheem"),
        rulesFor(byWord.get(i + 1) ?? [], w.uthmani, { natural: true }),
        `1:${a.number}:${i + 1}`,
      );
    });
  });
  assert.deepEqual(heavy, ["6:2", "7:1", "7:6", "7:9"]);
});

// Where the table's source (Tanzil) writes one word and Dugsi's text two
// (بَعۡدَ مَا), every later rule must still land on its own word.
test("2:181, 8:6 and 13:37: rules sit on the right words after the split one", async () => {
  const verse = async (ref: string) => {
    const [s, v] = ref.split(":").map(Number);
    const a = (await loadSurah(s)).ayat[v - 1];
    return { count: a.words.length, marked: Object.fromEntries(new Map(table(s)[v - 1])) };
  };
  assert.deepEqual(await verse("2:181"), {
    count: 14,
    marked: { 1: ["iqlab"], 2: ["madd_natural"], 5: ["madd_natural"], 6: ["ghunnah", "madd_munfasil"], 7: ["madd_natural"], 9: ["hamzat_wasl"], 10: ["madd_munfasil"], 11: ["ghunnah"], 12: ["hamzat_wasl", "lam_jalalah"], 14: ["madd_aarid"] },
  });
  assert.deepEqual(await verse("8:6"), {
    count: 12,
    marked: { 1: ["madd_natural"], 3: ["hamzat_wasl", "moon_letter"], 7: ["ghunnah"], 10: ["hamzat_wasl", "moon_letter"], 12: ["ikhfa", "madd_aarid"] },
  });
  assert.equal((await verse("13:37")).count, 20);
  assert.equal((await at("2:181:4")).uthmani.normalize("NFC"), "مَا".normalize("NFC"));
  assert.equal((await at("2:181:12")).uthmani.normalize("NFC"), "ٱللَّهَ".normalize("NFC"));
  assert.equal((await at("8:6:12")).uthmani.normalize("NFC"), "يَنظُرُونَ".normalize("NFC"));
  assert.equal((await at("13:37:16")).uthmani.normalize("NFC"), "ٱللَّهِ".normalize("NFC"));
  assert.equal((await at("13:37:20")).uthmani.normalize("NFC"), "وَاقٖ".normalize("NFC"));
});

test("every table entry is a known rule on a word that exists, in all 6236 verses", async () => {
  const known = new Set<string>([...Object.keys(RULES), ...UNCOLOURED]);
  let verses = 0;
  for (let s = 1; s <= 114; s++) {
    const surah = await loadSurah(s);
    const t = table(s);
    assert.equal(t.length, surah.ayat.length, `surah ${s}: verse count`);
    t.forEach((entry, v) => {
      verses++;
      let previous = 0;
      for (const [word, listed] of entry) {
        const ref = `${s}:${v + 1}:${word}`;
        assert.ok(Number.isInteger(word) && word > previous && word <= surah.ayat[v].words.length, ref);
        previous = word;
        for (const r of listed) assert.ok(known.has(r), `${ref}: unknown rule ${r}`);
      }
    });
  }
  assert.equal(verses, 6236);
});

// Counted from the files; a changed table must change these on purpose.
test("the number of words per rule over the whole Quran", () => {
  const count: Record<string, number> = {};
  for (let s = 1; s <= 114; s++) {
    for (const verse of table(s)) for (const [, listed] of verse) for (const r of listed) count[r] = (count[r] ?? 0) + 1;
  }
  assert.deepEqual(count, {
    hamzat_wasl: 13251,
    madd_natural: 8568,
    moon_letter: 5498,
    ikhfa: 5294,
    ghunnah: 4941,
    madd_aarid: 4543,
    silent: 4149,
    idgham_ghunnah: 3933,
    qalqalah: 3826,
    madd_munfasil: 3219,
    sun_letter: 2806,
    lam_jalalah: 2704,
    madd_muttasil: 1947,
    idgham: 1106,
    idgham_shafawi: 832,
    iqlab: 562,
    ikhfa_shafawi: 496,
    madd_lazim: 132,
  });
});

test("every rule has one colour, a place in the priority and in the legend", () => {
  const ids = Object.keys(RULES).sort();
  assert.deepEqual([...PRIORITY].sort(), ids);
  assert.deepEqual(GROUPS.flatMap((g) => g.rules).sort(), ids);
  assert.equal(primaryRuleColor(["shaddah", "sun_letter", "madd_aarid"]), "tj-sun-letter");
  assert.equal(primaryRuleColor(["qalqalah", "madd_muttasil"]), "tj-madd-muttasil");
  assert.equal(primaryRuleColor([]), null);
});
