import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const css = readFileSync("app/globals.css", "utf8");
const DARK = css.indexOf(':root[data-theme="dark"]');
type Rgb = [number, number, number];

function token(name: string, dark: boolean): Rgb {
  const m = new RegExp(`--c-${name}: (\\d+) (\\d+) (\\d+);`).exec(css.slice(dark ? DARK : 0));
  assert.ok(m, name);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

const linear = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
const luminance = ([r, g, b]: Rgb) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
const over = (ink: Rgb, back: Rgb, alpha: number) => ink.map((v, i) => v * alpha + back[i] * (1 - alpha)) as Rgb;

const files = ["app", "components"].flatMap((dir) =>
  (readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.endsWith(".tsx")).map((f) => join(dir, f)),
);

test("the formula gives the known values", () => {
  assert.equal(Math.round(contrast([0, 0, 0], [255, 255, 255])), 21);
  assert.equal(contrast([118, 118, 118], [255, 255, 255]).toFixed(2), "4.54");
});

test("faded text can be read on every background of the app, light and dark", () => {
  let seen = 0;
  for (const file of files) {
    for (const m of readFileSync(file, "utf8").matchAll(/(?<![\w-])text-(ink|paper-ink)\/(\d+)/g)) {
      const [use, name, percent] = m;
      seen++;
      const backs = name === "ink" ? ["shell", "surface", "surface-2", "paper-deep"] : ["paper", "surface"];
      for (const dark of [false, true])
        for (const back of backs) {
          const b = token(back, dark);
          const got = contrast(over(token(name, dark), b, Number(percent) / 100), b);
          assert.ok(got >= 4.5, `${file}: ${use} on ${back}${dark ? " (dark)" : ""} is ${got.toFixed(2)}`);
        }
    }
  }
  // The scan finds them: secondary text is on nearly every screen.
  assert.ok(seen > 50);
});

/** A verdict colour, written as a hex value. */
function hex(name: string, dark: boolean): Rgb {
  const m = new RegExp(`--${name}: #(..)(..)(..);`).exec(css.slice(dark ? DARK : 0));
  assert.ok(m, name);
  return [1, 2, 3].map((i) => parseInt(m[i], 16)) as Rgb;
}

test("the colours of text can be read on every background, light and dark", () => {
  for (const dark of [false, true])
    for (const back of ["shell", "surface", "surface-2", "paper"]) {
      const b = token(back, dark);
      for (const [name, c] of [
        ["good", hex("good", dark)],
        ["bad", hex("bad", dark)],
        ["gold-soft", token("gold-soft", dark)],
        ["emerald-bright", token("emerald-bright", dark)],
      ] as [string, Rgb][])
        assert.ok(contrast(c, b) >= 4.5, `${name} on ${back}${dark ? " (dark)" : ""} is ${contrast(c, b).toFixed(2)}`);
    }
});

test("wrong, skipped and unheard words can be read, and a line tells grey from green", () => {
  for (const name of ["wrong", "muted"])
    for (const dark of [false, true])
      for (const back of ["paper", "surface"]) {
        const got = contrast(hex(name, dark), token(back, dark));
        assert.ok(got >= 4.5, `${name} on ${back}${dark ? " (dark)" : ""} is ${got.toFixed(2)}`);
      }
  const rule = (name: string) => new RegExp(`\\.word-${name} \\{([^}]*)\\}`).exec(css)?.[1] ?? "";
  assert.match(rule("wrong"), /[^-]color: var\(--wrong\)/);
  for (const [name, line] of [["missing", "dotted"], ["unclear", "dashed"]]) {
    assert.match(rule(name), /[^-]color: var\(--muted\)/);
    assert.match(rule(name), new RegExp(`underline ${line}`));
  }
  for (const name of ["wrong", "missing", "unclear"]) assert.doesNotMatch(rule(name), /opacity/);
});

test("a nearly right word can be read on the page", () => {
  for (const dark of [false, true]) {
    const close = over(hex("good", dark), hex("warn", dark), 0.7);
    for (const back of ["paper", "surface"]) assert.ok(contrast(close, token(back, dark)) >= 4.5, `${back} ${dark}`);
  }
});

test("faded text in globals.css can be read, apart from words outside the chosen range", () => {
  let seen = 0;
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const m = /(?:^|[;\s])color: rgb\(var\(--c-([\w-]+)\) \/ ([\d.]+)\)/.exec(body);
    if (!m || selector.includes(".word-far")) continue;
    seen++;
    for (const dark of [false, true])
      for (const back of ["paper", "surface"]) {
        const b = token(back, dark);
        const got = contrast(over(token(m[1], dark), b, Number(m[2])), b);
        assert.ok(got >= 4.5, `${selector.trim()} on ${back}${dark ? " (dark)" : ""} is ${got.toFixed(2)}`);
      }
  }
  assert.ok(seen > 0);
});

test("text uses the app's own colours, which follow light and dark", () => {
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    assert.doesNotMatch(text, /(?<![\w-])text-(amber|red|yellow|orange|green)-\d/, file);
    assert.doesNotMatch(text, /(?<![\w-])text-emerald(?!-bright)/, file);
    assert.doesNotMatch(text, /tone="(var\(--(warn|muted|wrong)\)|#)/, file);
  }
});

test("a build never has to fetch a typeface", () => {
  for (const file of files) assert.doesNotMatch(readFileSync(file, "utf8"), /next\/font\/google|fonts\.g(oogleapis|static)/, file);
});
