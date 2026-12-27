import { test } from "node:test";
import assert from "node:assert/strict";
import { tajweedContrasts } from "../scripts/tajweed-contrast";
import { RULES } from "../lib/tajweed/rules";

test("every tajweed colour reads on paper and card, light and dark (4.5:1)", () => {
  const all = tajweedContrasts();
  const classes = Object.values(RULES).map((r) => r.color).sort();
  for (const theme of ["light", "dark"]) {
    assert.deepEqual(all.filter((c) => c.theme === theme).map((c) => c.name).sort(), classes, theme);
  }
  for (const c of all) assert.ok(c.paper >= 4.5 && c.card >= 4.5, `${c.theme} ${c.name} ${c.paper.toFixed(2)}/${c.card.toFixed(2)}`);
});
