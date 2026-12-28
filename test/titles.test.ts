import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync } from "node:fs";
import { tabTitle } from "../lib/titles";

test("every page has a tab title in both languages", () => {
  const pages = readdirSync("app", { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(`app/${d.name}/page.tsx`)).map((d) => `/${d.name}/`);
  for (const path of ["/", ...pages]) {
    assert.doesNotMatch(tabTitle(path, "sv"), /finns inte/, path);
    assert.notEqual(tabTitle(path, "sv"), tabTitle(path, "en"), path);
  }
});

test("an address that leads nowhere says so", () => {
  assert.equal(tabTitle("/nowhere/", "sv"), "Sidan finns inte | Dugsi");
  assert.equal(tabTitle("/nowhere", "en"), "Page not found | Dugsi");
});
