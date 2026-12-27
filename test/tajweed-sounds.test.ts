// The stored sounds against the text on screen, for the whole Quran, and what
// is said about them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadSurah } from "../lib/quran";
import { readSoundWords } from "./support/sounds";
import { expectedSound, signIds, type SoundWord } from "../lib/tajweed/sound-text";
import { LIMITS } from "../lib/tajweed/limits";
import { RULES } from "../lib/tajweed/rules";
import { JUDGED_RULES, remarkText, SOUND_RULES, tajweedLine } from "../lib/tajweed/remark";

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

test("every rule that is judged has a name and an advice, and the ghunnah is held back", () => {
  assert.deepEqual(Object.keys(SOUND_RULES).sort(), Object.keys(LIMITS).sort());
  for (const r of ["madd_natural", "madd_munfasil", "madd_muttasil", "madd_lazim", "ghunnah", "idgham_ghunnah", "ikhfa", "iqlab", "qalqalah", "shaddah"] as const)
    assert.ok(r in RULES, `${r} is not a rule of the page`);
  assert.ok(!JUDGED_RULES.includes("ghunnah") && !JUDGED_RULES.includes("idgham_ghunnah"));
});

test("a remark says what to do, and how long it was held where that means something", () => {
  assert.equal(remarkText("madd_lazim", 2.2), "Hold it for 6 counts. You held it for about 2.");
  assert.equal(remarkText("qalqalah", null), "Let the letter bounce with a short echo.");
  assert.ok(!remarkText("shaddah", 0.8).includes("You held"));
  assert.ok(!remarkText("madd_natural", 0.4).includes("You held"));
});

test("silence is never taken for all right: the line says when nothing was checked", () => {
  const ready = { status: "ready", percent: 100 };
  assert.equal(tajweedLine(null, null), null, "switched off: nothing is said");
  assert.match(tajweedLine(null, ready)!, /not checked/);
  assert.match(tajweedLine(null, { status: "loading", percent: 40 })!, /not checked.*40%/);
  assert.match(tajweedLine(null, { status: "failed", percent: 0 })!, /not checked/);
  assert.match(tajweedLine({ remarks: [], judged: {} }, ready)!, /not checked/);
  assert.equal(tajweedLine({ remarks: [], judged: { madd_natural: 3, qalqalah: 1 } }, ready), "4 places with a tajweed rule checked. Nothing to remark on.");
});
