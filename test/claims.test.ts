import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// What Dugsi says about its vowel checking has to be what was measured, and
// what it says about others' work has to be true.

const read = (p: string) => readFileSync(p, "utf8");
const flat = (p: string) => read(p).replace(/\s*\n\s*(\/\/ ?)?/g, " ").replace(/\s+/g, " ");

test("README and /about quote the measured vowel numbers, and nothing else", async () => {
  const { VOWELS_MEASURED, MISTAKES } = await import("../lib/listen/vowel-measured");
  assert.ok(flat("README.md").includes(VOWELS_MEASURED), `README must say: ${VOWELS_MEASURED}`);
  assert.ok(read("app/about/page.tsx").includes("${VOWELS_MEASURED}"));
  assert.ok(MISTAKES.computer <= MISTAKES.vowelModelAlone);
});

test("the numbers say whose voices they come from, and what was not measured", async () => {
  const { VOWELS_MEASURED, UNSEEN_VOICES, EVERYDAY } = await import("../lib/listen/vowel-measured");
  assert.match(VOWELS_MEASURED, /not trained on/);
  assert.match(VOWELS_MEASURED, /synthetic voice/);
  // The worse numbers are said too, not only the reciters'.
  for (const r of [EVERYDAY.clips, EVERYDAY.students]) assert.ok(VOWELS_MEASURED.includes(`${r.alarms} of ${String(r.words).replace(/(\d)(\d{3})$/, "$1 $2")}`));
  assert.match(VOWELS_MEASURED, /nobody has listened again/);
  assert.match(VOWELS_MEASURED, /not been measured on children/);
  assert.equal(new Set(UNSEEN_VOICES.map((v) => v.name)).size, 6);
});

test("no claim stronger than what is true", () => {
  for (const p of ["README.md", "app/about/page.tsx", "lib/listen/vowel-model.ts", "scripts/eval/vowels.ts", "components/Reciter.tsx", "lib/listen/vowel-note.ts"]) {
    const t = flat(p);
    assert.doesNotMatch(t, /without guessing/i, p);
    assert.doesNotMatch(t, /exactly as the app/i, p);
    assert.doesNotMatch(t, /no language model to smooth/i, p);
  }
  // The browser downloads a pinned revision; nothing hashes what arrives.
  assert.match(flat("THIRD_PARTY.md"), /does not check the bytes/);
  assert.doesNotMatch(read("public/vowel-worker.js"), /digest/, "if the worker checks the bytes now, say so in THIRD_PARTY.md");
});

test("README says when the vowels are not checked", () => {
  const t = flat("README.md");
  assert.match(t, /browser's own speech service listens, the vowels are not checked/);
  assert.match(t, /never got to a piece/);
});

test("Tanzil's notice goes with its text, and /about names it and links to it", () => {
  const notice = flat("lib/quran/ctc/NOTICE.txt").replace(/ ?# ?/g, " ");
  assert.match(notice, /Copyright \(C\) 2007-\d{4} Tanzil Project/);
  assert.match(notice, /Creative Commons Attribution 3\.0/);
  assert.match(notice, /changing (it|the text) is not allowed/i);
  const about = read("app/about/page.tsx");
  assert.match(about, /Tanzil Quran Text, Simple Plain/);
  assert.match(about, /https:\/\/tanzil\.net/);
  assert.match(about, /Copyright \(C\) 2007-\d{4} Tanzil Project/);
});

test("README and /about quote the measured tajweed numbers, and say what was not measured", async () => {
  const { TAJWEED_MEASURED, TAJWEED_EDGES, STUDENTS, UNSEEN_RECITERS } = await import("../lib/tajweed/measured");
  const { LIMITS, HELD_BACK } = await import("../lib/tajweed/limits");
  assert.ok(flat("README.md").includes(TAJWEED_MEASURED), `README must say: ${TAJWEED_MEASURED}`);
  assert.ok(flat("README.md").includes(TAJWEED_EDGES));
  assert.ok(read("app/about/page.tsx").includes("{TAJWEED_MEASURED}"));
  assert.ok(read("app/about/page.tsx").includes("{TAJWEED_EDGES}"));
  assert.match(TAJWEED_MEASURED, /misses most slips[\s\S]*have not been measured on real slips/);
  assert.ok(UNSEEN_RECITERS.flagged / UNSEEN_RECITERS.places < 0.005);
  for (const [rule, r] of Object.entries(STUDENTS.rules)) {
    assert.ok(rule in LIMITS && !HELD_BACK.has(rule as never), `${rule} is shown`);
    assert.ok(r.caught <= r.slips, rule);
    // The sentence gives every slip the expert heard, not only the judged ones.
    assert.ok(TAJWEED_MEASURED.includes(`${r.caught} of ${r.slips} `), rule);
  }
});

test("the licences go with what Dugsi serves of others' work", async () => {
  const { TAJWEED_MODEL } = await import("../lib/listen/tajweed-model");
  const { createHash } = await import("node:crypto");
  const file = readFileSync(`public/${TAJWEED_MODEL.file}`);
  assert.equal(file.length, TAJWEED_MODEL.bytes);
  assert.equal(createHash("sha256").update(file).digest("hex"), TAJWEED_MODEL.sha256);
  assert.match(read("public/models/LICENSE-tajweed-v2.txt"), /Changed by Dugsi[\s\S]*Apache License/);
  assert.match(read("public/sounds/NOTICE.txt"), /quran-transcript[\s\S]*Permission is hereby granted/);
});
