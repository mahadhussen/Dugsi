// The stored sounds against the text on screen, for the whole Quran, and what
// is said about them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadSurah } from "../lib/quran";
import { readSoundWords } from "./support/sounds";
import { expectedSound, signIds, type SoundWord } from "../lib/tajweed/sound-text";
import { LIMITS, type SoundRule } from "../lib/tajweed/limits";
import { RULES } from "../lib/tajweed/rules";
import { JUDGED_RULES, remarkText, SOUND_RULES, tajweedLine, type TajweedMissed } from "../lib/tajweed/remark";
import type { RuleTable } from "../lib/tajweed/table";
import type { RuleId } from "../lib/quran/types";

test("every word of the Quran has its sound, but for six verses divided otherwise", async () => {
  const without: string[] = [];
  for (let id = 1; id <= 114; id++) {
    const { ayat } = await loadSurah(id);
    const sounds = readSoundWords(id, ayat);
    assert.equal(sounds.length, ayat.reduce((n, a) => n + a.words.length, 0), `surah ${id}`);
    let at = 0;
    for (const a of ayat) {
      const verse = sounds.slice(at, (at += a.words.length));
      if (verse.some((w) => !w)) {
        assert.ok(verse.every((w) => !w), `${id}:${a.number}: a verse is judged whole or not at all`);
        without.push(`${id}:${a.number}`);
        continue;
      }
      const said = expectedSound(verse as SoundWord[], [], { munfasil: 4, stop: 4 });
      assert.ok(said.text && signIds(said.text).every(Boolean), `${id}:${a.number}: a sign the model does not have`);
      for (const u of said.units) assert.ok(u.start < u.end && u.end <= said.text.length && u.word < verse.length, `${id}:${a.number}`);
    }
  }
  assert.deepEqual(without, ["2:72", "15:7", "27:20", "36:22", "37:164", "41:47"]);
});

test("a part of a surah gives the same sounds as the whole", async () => {
  const { ayat } = await loadSurah(2);
  const all = readSoundWords(2, ayat);
  const before = ayat.slice(0, 254).reduce((n, a) => n + a.words.length, 0);
  assert.deepEqual(readSoundWords(2, ayat.slice(254, 256)), all.slice(before, before + ayat[254].words.length + ayat[255].words.length));
});

test("every rule that is judged has a name and an advice, and the doubtful ones are held back", () => {
  assert.deepEqual(Object.keys(SOUND_RULES).sort(), Object.keys(LIMITS).sort());
  for (const r of ["madd_natural", "madd_munfasil", "madd_muttasil", "madd_lazim", "ghunnah", "idgham_ghunnah", "ikhfa", "iqlab", "ikhfa_shafawi", "qalqalah", "shaddah", "idgham"] as const)
    assert.ok(r in RULES, `${r} is not a rule of the page`);
  assert.deepEqual(JUDGED_RULES, ["madd_natural", "madd_munfasil", "madd_muttasil", "madd_lazim", "ikhfa", "qalqalah", "shaddah", "idgham"]);
});

test("a remark says what to do, and how long it was held where that means something", () => {
  assert.equal(remarkText("madd_lazim", 2.2), "Hold it for 6 counts. You held it for about 2.");
  assert.equal(remarkText("qalqalah", null), "Let the letter bounce with a short echo.");
  assert.ok(!remarkText("shaddah", 0.8).includes("You held"));
  assert.ok(!remarkText("madd_natural", 0.4).includes("You held"));
});

test("the number of counts is told only when it is the fault", () => {
  assert.equal(remarkText("ikhfa", 1.93), "Hide the noon and hold the nasal sound for about 2 counts.");
  assert.ok(!remarkText("madd_muttasil", 3.5).includes("You held"));
  assert.match(remarkText("madd_muttasil", 3.4), /You held it for about 3\.$/);
  for (const [rule, { least }] of Object.entries(SOUND_RULES))
    for (let c = 0; c < 8; c += 0.1) {
      const told = /about (\d)\.$/.exec(remarkText(rule as SoundRule, c).replace(SOUND_RULES[rule as SoundRule].advice, ""))?.[1];
      if (told) assert.ok(least !== undefined && +told < least, `${rule} at ${c.toFixed(1)}: held for about ${told}, asked for ${least}`);
    }
});

test("silence is never taken for all right: the line says why nothing was checked", () => {
  assert.equal(tajweedLine(null, null), null, "not asked for: nothing is said");
  const all: TajweedMissed[] = ["off", "saver", "sounds", "browser", "loading", "failed", "late", "verse", "unclear"];
  const lines = all.map((m) => tajweedLine(null, m)!);
  for (const l of lines) assert.match(l, /not checked/);
  assert.equal(new Set(lines).size, all.length, "each reason in its own words");
  assert.match(tajweedLine({ remarks: [], places: [] }, "unclear")!, /not checked/);
  const places = [0, 1, 2, 3].map((refIndex) => ({ refIndex, rule: "qalqalah" as const }));
  assert.equal(tajweedLine({ remarks: [], places }, "unclear"), "4 places with a tajweed rule checked. Nothing to remark on.");
});

// The page is coloured from one table and the ear judges from another. Both
// name the rule to the reciter, so they must name the same one.
test("the ear and the page call every rule by the same name, in the whole Quran", async () => {
  const NAME: Partial<Record<string, RuleId>> = {
    munfasil: "madd_munfasil", muttasil: "madd_muttasil", lazim: "madd_lazim", iqlab: "iqlab", ikhfa: "ikhfa", ikhfa_shafawi: "ikhfa_shafawi", qalqalah: "qalqalah",
  };
  const differ: string[] = [];
  for (let id = 1; id <= 114; id++) {
    const { ayat } = await loadSurah(id);
    const sounds = readSoundWords(id, ayat);
    const table = JSON.parse(readFileSync(`lib/quran/rules/${id}.json`, "utf8")) as RuleTable;
    let k = 0;
    for (const a of ayat) {
      const page = new Map(table[a.number - 1]);
      a.words.forEach((w, i) => {
        const s = sounds[k++];
        if (!s) return;
        const heard = new Set(s.forms.m[1].map(([kind]) => NAME[kind]).filter(Boolean));
        for (const r of new Set(Object.values(NAME))) if (heard.has(r) !== !!page.get(i + 1)?.includes(r!)) differ.push(`${id}:${a.number}:${i + 1} ${r}`);
        // Noon and tanwin before laam and raa, and a doubled letter: read off the text.
        for (const [kind, from] of s.forms.m[1]) {
          const letter = s.forms.m[0][from];
          if (kind === "idgham" && !"لر".includes(letter)) differ.push(`${id}:${a.number}:${i + 1} idgham on ${letter}`);
          if (kind === "shadda" && !w.uthmani.includes("\u0651")) differ.push(`${id}:${a.number}:${i + 1} shaddah`);
        }
      });
    }
  }
  // The letters that open some surahs are spelled out: inside their names are
  // an ikhfa and a qalqalah the page colours as madd lazim only.
  assert.deepEqual(differ, ["7:1:1 qalqalah", "19:1:1 ikhfa", "19:1:1 qalqalah", "27:1:1 ikhfa", "38:1:1 qalqalah", "42:2:1 ikhfa"]);
});
