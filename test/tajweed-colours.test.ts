import { test } from "node:test";
import assert from "node:assert/strict";
import { tajweedContrasts } from "../scripts/tajweed-contrast";
import type { RuleId } from "../lib/quran/types";
import { FAMILIES, RULES, coloursIn, familiesIn, notesIn, wordColour } from "../lib/tajweed/rules";

test("every tajweed colour reads on paper and card, light and dark (4.5:1)", () => {
  const all = tajweedContrasts();
  const classes = Object.values(RULES).map((r) => r.color).sort();
  for (const theme of ["light", "dark"]) {
    assert.deepEqual(all.filter((c) => c.theme === theme).map((c) => c.name).sort(), classes, theme);
  }
  for (const c of all) assert.ok(c.paper >= 4.5 && c.card >= 4.5, `${c.theme} ${c.name} ${c.paper.toFixed(2)}/${c.card.toFixed(2)}`);
});

test("no colour is pink", () => {
  for (const { theme, name, hex } of tajweedContrasts()) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const [hi, lo] = [Math.max(r, g, b), Math.min(r, g, b)];
    // Pink is red leaning to blue: the hues from magenta to just short of red.
    const pink = hi === r && b > g && (b - g) / (hi - lo) > 0.1;
    assert.ok(!pink, `${theme} ${name} ${hex}`);
  }
});

const word = (uthmani: string, ...rules: RuleId[]) => ({ uthmani, rules });

test("the page has three colours, and leaves the rest of the words black", () => {
  assert.equal(new Set(FAMILIES.map((f) => f.color)).size, 3);
  assert.equal(wordColour(["qalqalah", "madd_muttasil"], false), "tj-madd-muttasil");
  assert.equal(wordColour(["madd_munfasil"], false), "tj-madd-muttasil");
  assert.equal(wordColour(["iqlab", "shaddah"], false), "tj-ghunnah");
  assert.equal(wordColour(["qalqalah", "moon_letter"], false), "tj-qalqalah");
  for (const quiet of ["shaddah", "sun_letter", "moon_letter", "lam_jalalah", "madd_aarid", "idgham"] as RuleId[]) assert.equal(wordColour([quiet], false), null, quiet);
  assert.equal(wordColour(["shaddah"], true), "tj-shaddah");
});

test("the notes explain exactly the colours that are seen", () => {
  const words = [word("a", "ikhfa"), word("b", "madd_lazim", "ghunnah"), word("a", "ikhfa"), word("c", "shaddah"), word("d", "ghunnah")];
  assert.deepEqual(
    notesIn(words).map((f) => [f.id, f.rules.map((r) => [r.id, r.words.map((w) => `${w.text} ${w.color}`)])]),
    [
      ["long", [["madd_lazim", ["b tj-madd-muttasil"]]]],
      // b is hummed too: it stands here as well, in the red it has on the page.
      ["nose", [["ikhfa", ["a tj-ghunnah"]], ["ghunnah", ["b tj-madd-muttasil", "d tj-ghunnah"]]]],
    ],
  );
  assert.deepEqual(familiesIn(words), ["long", "nose"]);
  assert.deepEqual(familiesIn([words[1]]), ["long"], "the page explains the colour that is seen");
  assert.deepEqual(coloursIn(words).map((c) => c.id), ["madd_lazim", "ikhfa", "ghunnah", "shaddah"]);
  assert.deepEqual(coloursIn([words[1]]).map((c) => c.id), ["madd_lazim"]);
  assert.deepEqual(coloursIn([words[1]], true).map((c) => c.id), ["madd_lazim", "ghunnah"]);
  assert.deepEqual(familiesIn([word("c", "shaddah")]), []);
});
