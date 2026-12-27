// Contrast of every tajweed colour against the mushaf paper and the card
// surface, light and dark, computed from app/globals.css (WCAG 2.x).
// Run: npx tsx scripts/tajweed-contrast.ts
import fs from "node:fs";
import path from "node:path";

export interface Contrast {
  theme: "light" | "dark";
  name: string;
  hex: string;
  paper: number;
  card: number;
}

type Rgb = number[];

const luminance = (rgb: Rgb) => {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export function ratio(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

export function tajweedContrasts(): Contrast[] {
  const css = fs.readFileSync(path.join(__dirname, "..", "app", "globals.css"), "utf8");
  const block = (selector: string) => {
    const start = css.indexOf(`\n${selector} {`);
    const vars = new Map<string, Rgb>();
    for (const m of css.slice(start, css.indexOf("\n}", start)).matchAll(/--([\w-]+):\s*(\d+) (\d+) (\d+);/g)) {
      vars.set(m[1], [Number(m[2]), Number(m[3]), Number(m[4])]);
    }
    return vars;
  };
  const themes = [
    ["light", block(":root")],
    ["dark", block(':root[data-theme="dark"]')],
  ] as const;
  return themes.flatMap(([theme, vars]) =>
    [...vars]
      .filter(([name]) => name.startsWith("tj-"))
      .map(([name, rgb]) => ({
        theme,
        name,
        hex: `#${rgb.map((v) => v.toString(16).padStart(2, "0")).join("")}`,
        paper: ratio(rgb, vars.get("c-paper")!),
        card: ratio(rgb, vars.get("c-surface")!),
      })),
  );
}

if (require.main === module) {
  for (const c of tajweedContrasts()) {
    console.log(c.theme.padEnd(6), c.name.padEnd(20), c.hex, c.paper.toFixed(2), c.card.toFixed(2));
  }
}
