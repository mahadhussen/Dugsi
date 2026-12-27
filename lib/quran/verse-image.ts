// A verse as a picture to share. The layout is a pure function (text widths are
// handed in), the drawing is a few lines of canvas. The Quran text is only ever
// broken at its spaces, never inside a word.

export const IMAGE_WIDTH = 1080;
const MARGIN = 84;
export const TEXT_WIDTH = IMAGE_WIDTH - MARGIN * 2;

/**
 * Greedy line breaking at ordinary spaces (U+0020) only: a thin space inside a
 * word of the text does not break it. Each paragraph is a list of lines;
 * joining the lines with " " and the paragraphs with "\n" gives the text back,
 * character for character.
 */
export function wrapText(text: string, maxWidth: number, measure: (line: string) => number): string[][] {
  return text.split("\n").map((paragraph) => {
    const lines: string[] = [];
    let line: string | null = null;
    for (const word of paragraph.split(" ")) {
      const longer: string = line === null ? word : `${line} ${word}`;
      // A word wider than the line stands alone; it is never cut.
      if (line !== null && line !== "" && word !== "" && measure(longer) > maxWidth) {
        lines.push(line);
        line = word;
      } else line = longer;
    }
    lines.push(line ?? "");
    return lines;
  });
}

// Solid colours from app/globals.css, so the picture can be light or dark
// whatever the app is set to. test/verse-share.test.ts checks their contrast.
export const PALETTE = {
  light: { back: "#fffdf8", ink: "#211b16", soft: "#5a4f43", gold: "#805e1a" },
  dark: { back: "#1e1c19", ink: "#eee8dc", soft: "#d5cdbf", gold: "#e2c478" },
};

export interface ImageText {
  arabic: string;
  /** The verse number in Arabic digits; the Quran typeface frames it. */
  number: string;
  /** Left out when the picture is the Arabic alone. */
  translation?: { text: string; notes?: string; by: string };
  reference: string;
}

export interface Fonts {
  quran: string;
  ui: string;
}

export interface Run {
  text: string;
  font: string;
  colour: "ink" | "soft" | "gold";
  rtl: boolean;
  align: "center" | "left";
  x: number;
  y: number;
  part: "arabic" | "translation" | "notes" | "foot";
}

export type Measure = (text: string, font: string) => number;

export function layoutImage(content: ImageText, fonts: Fonts, measure: Measure): { height: number; runs: Run[]; rule: number | null } {
  const runs: Run[] = [];
  let y = MARGIN;
  let rule: number | null = null;

  const block = (text: string, part: Run["part"], size: number, leading: number, opts: Partial<Run> & { weight?: number } = {}) => {
    const rtl = part === "arabic";
    const font = rtl ? `${size}px ${fonts.quran}` : `${opts.weight ?? 600} ${size}px ${fonts.ui}`;
    const paragraphs = wrapText(text, TEXT_WIDTH, (l) => measure(l, font));
    // The verse number does not stand on a line by itself.
    if (rtl) {
      const lines = paragraphs[paragraphs.length - 1];
      const before = lines[lines.length - 2]?.split(" ");
      if (lines[lines.length - 1] === content.number && before && before.length > 1) {
        lines[lines.length - 1] = `${before.pop()} ${content.number}`;
        lines[lines.length - 2] = before.join(" ");
      }
    }
    const count = paragraphs.reduce((n, p) => n + p.length, 0);
    const align = opts.align ?? (count > 3 && !rtl ? "left" : "center");
    for (const lines of paragraphs)
      for (const line of lines) {
        y += size * leading;
        runs.push({ text: line, font, colour: opts.colour ?? "ink", rtl, align, x: align === "left" ? MARGIN : IMAGE_WIDTH / 2, y: Math.round(y - size * leading * 0.3), part });
      }
  };

  // Long verses get a smaller, still comfortably readable, size.
  block(`${content.arabic} ${content.number}`, "arabic", content.arabic.length > 150 ? 56 : 72, 2);
  const t = content.translation;
  if (t) {
    y += 36;
    rule = y;
    y += 24;
    block(t.text, "translation", t.text.length > 500 ? 36 : 40, 1.5);
    if (t.notes) {
      y += 24;
      block(t.notes, "notes", 30, 1.5, { colour: "soft", align: "left" });
    }
    y += 20;
    block(t.by, "foot", 26, 1.45, { colour: "soft", align: "center" });
  }
  y += 40;
  block(content.reference, "foot", 34, 1.4, { colour: "gold", weight: 800, align: "center" });
  y += 16;
  block("Dugsi", "foot", 24, 1.4, { colour: "soft", align: "center" });
  return { height: Math.round(y + MARGIN * 0.75), runs, rule };
}

/** The app's own typefaces, read from the CSS variables. */
function appFonts(): Fonts {
  const style = getComputedStyle(document.documentElement);
  const read = (name: string) => style.getPropertyValue(name).trim();
  return { quran: read("--font-quran"), ui: read("--font-ui") };
}

export async function renderVerseImage(content: ImageText, dark: boolean): Promise<{ blob: Blob; width: number; height: number }> {
  const fonts = appFonts();
  const t = content.translation;
  const latin = [t?.text, t?.notes, t?.by, content.reference, "Dugsi"].filter(Boolean).join(" ");
  // A canvas does not fetch typefaces by itself: without this the first
  // picture would be drawn in whatever the device has.
  await Promise.all([
    document.fonts.load(`56px ${fonts.quran}`, `${content.arabic} ${content.number}`),
    document.fonts.load(`600 40px ${fonts.ui}`, latin),
    document.fonts.load(`800 34px ${fonts.ui}`, content.reference),
  ]);

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No canvas");
  const { height, runs, rule } = layoutImage(content, fonts, (text, font) => {
    ctx.font = font;
    ctx.direction = "ltr";
    return ctx.measureText(text).width;
  });
  canvas.width = IMAGE_WIDTH;
  canvas.height = height;
  const colours = PALETTE[dark ? "dark" : "light"];
  ctx.fillStyle = colours.back;
  ctx.fillRect(0, 0, IMAGE_WIDTH, height);
  // The double frame of a mushaf page.
  ctx.strokeStyle = colours.gold;
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, IMAGE_WIDTH - 56, height - 56);
  ctx.lineWidth = 1;
  ctx.strokeRect(38, 38, IMAGE_WIDTH - 76, height - 76);
  if (rule !== null) {
    ctx.fillStyle = colours.gold;
    ctx.fillRect(IMAGE_WIDTH / 2 - 60, rule, 120, 3);
  }
  ctx.textBaseline = "alphabetic";
  for (const run of runs) {
    ctx.font = run.font;
    ctx.fillStyle = colours[run.colour];
    ctx.direction = run.rtl ? "rtl" : "ltr";
    ctx.textAlign = run.align;
    ctx.fillText(run.text, run.x, run.y, TEXT_WIDTH);
  }
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
  if (!blob) throw new Error("No image");
  return { blob, width: IMAGE_WIDTH, height };
}
