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
  const seen = new Set<string>();
  for (const file of files) {
    for (const m of readFileSync(file, "utf8").matchAll(/(?<![\w-])text-(ink|paper-ink)\/(\d+)/g)) {
      const [use, name, percent] = m;
      seen.add(use);
      const backs = name === "ink" ? ["shell", "surface", "surface-2"] : ["paper", "surface"];
      for (const dark of [false, true])
        for (const back of backs) {
          const b = token(back, dark);
          const got = contrast(over(token(name, dark), b, Number(percent) / 100), b);
          assert.ok(got >= 4.5, `${file}: ${use} on ${back}${dark ? " (dark)" : ""} is ${got.toFixed(2)}`);
        }
    }
  }
  assert.ok(seen.size > 2);
});

test("the reciting screen has no text in Tailwind's fixed amber and red", () => {
  for (const file of ["components/Reciter.tsx", "components/MistakeReview.tsx", "components/TajweedReview.tsx"])
    assert.doesNotMatch(readFileSync(file, "utf8"), /(?<![\w-])text-(amber|red)-\d/, file);
});

test("a build never has to fetch a typeface", () => {
  for (const file of files) assert.doesNotMatch(readFileSync(file, "utf8"), /next\/font\/google|fonts\.g(oogleapis|static)/, file);
});
