// Builds lib/dua/data.json and lib/dua/chapters.json from the raw snapshot of
// Hisn al-Muslim plus the hand corrections. Deterministic: same input, same
// output, and it stops at the first thing that does not add up.
//   node --import tsx scripts/dua/build.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { arabic, english, groups, latin, sentence, tidyArabic, uncount, vocalise } from "./clean.mjs";
import { OVERRIDES } from "./overrides.mjs";
import { LATIN, VOWELS } from "./corrections.mjs";
import { CHAPTERS, TOPICS } from "./chapters.mjs";
import { TITLES_AR } from "./titles-ar.mjs";
import { fatiha } from "../../lib/quran/fatiha.ts";

const at = (p) => new URL(p, import.meta.url);
// NFC: the source writes shadda + vowel in either order; the patterns need one.
const raw = JSON.parse(readFileSync(at("./hisn-raw.json"), "utf8")).map((r) => ({ ...r, ar: r.ar.normalize("NFC") }));
const byId = new Map(raw.map((r) => [r.id, r]));
const die = (id, why) => {
  throw new Error(`dua ${id}: ${why}`);
};

const surahs = {};
const surah = (n) => (surahs[n] ??= JSON.parse(readFileSync(at(`../../lib/quran/data/${n}.json`), "utf8")));
// Al-Fatiha 1 word for word; its Latin and English as in An-Naml 30, so they
// match the rest of the corpus.
const BASMALA = {
  text: fatiha.ayat[0].words.map((w) => w.uthmani).join(" "),
  translit: "Bismi Allahi alrrahmani alrraheemi",
  translation: "In the name of Allah, the Entirely Merciful, the Especially Merciful.",
};
for (const k of ["translit", "translation"]) {
  const naml = surah(27).verses[29][k].toLowerCase();
  if (!naml.includes(BASMALA[k].toLowerCase().replace(/\.$/, ""))) die("basmala", `${k} differs from An-Naml 30`);
}

function fromQuran(id, o) {
  const ar = [];
  const tr = [];
  const en = [];
  for (const [s, a, b] of o.q) {
    if (o.basmala) {
      ar.push(BASMALA.text);
      tr.push(BASMALA.translit);
      en.push(BASMALA.translation);
    }
    const vs = surah(s).verses.filter((v) => v.n >= a && v.n <= b);
    if (vs.length !== b - a + 1) die(id, `Quran ${s}:${a}-${b} not found`);
    let text = vs.map((v) => (vs.length > 1 ? `${v.text} ۝` : v.text)).join(" ");
    if (o.from) {
      const cut = vs[0].text.search(/(?<=\s)رَب/u);
      if (cut < 0) die(id, "start of the supplication not found");
      text = vs[0].text.slice(cut);
    }
    ar.push(text);
    const latinText = vs.map((v) => v.translit).join(". ");
    tr.push(o.from ? latinText.slice(latinText.indexOf("rabbana")) : latinText);
    // A verse to a line, as on the Quran page: many end without a full stop.
    // The translation opens a quotation and leaves it open across verses.
    let lines = vs.map((v) => v.translation).join("\n");
    for (const [x, y] of o.close ?? []) lines = swapAll(id, lines, [[x, y]], "closing quotation");
    if ((lines.match(/"/g) ?? []).length % 2) lines = lines.replace(/[.,]?$/, (e) => (e || ".") + '"');
    en.push(lines);
  }
  return { ar: ar.join("\n"), tr: tr.map((t) => sentence(latin(t))).join("\n"), en: en.join("\n") };
}

/** Split "(main)(note)(note)" the way the source means it. */
function parts(s, join = 1) {
  if (!s.trim()) return ["", []];
  if (!s.trim().startsWith("(")) return [s, []];
  const g = groups(s);
  return [g.slice(0, join).join(" "), g.slice(join)];
}

/** Sentences start with a capital and end with a full stop. */
const finish = (s) =>
  s
    .replace(/(?<!\b(?:i\.e|e\.g))([.] )(ʿ?)([a-z])/g, (_, a, b, c) => a + b + c.toUpperCase())
    .replace(/[^.!?…\])”)\n]$/gm, "$&.")
    .replace(/ and\.$/, ".");

const swapAll = (id, s, pairs, what) =>
  pairs.reduce((t, [a, b]) => {
    const n = t.replace(a, b);
    if (n === t) die(id, `${what}: "${a}" not found`);
    return n;
  }, s);

const out = [];
for (const r of raw) {
  const o = OVERRIDES[r.id] ?? {};
  const kind = o.kind ?? "say";
  const quran = o.q ? fromQuran(r.id, o) : null;

  let ar = quran?.ar;
  if (o.fix) {
    // Same letters as the source, vowel signs aside (its last word lost its case ending).
    const bones = (s) => s.replace(/[^\u0621-\u063A\u0641-\u064A]/g, "").replace(/[أإآ]/g, "ا").replace(/ا$/, "");
    if (bones(o.fix) !== bones(r.ar)) die(r.id, "the corrected Arabic has other letters than the source");
    ar = o.fix;
  }
  if (!ar && o.pick) {
    for (const p of o.pick) if (!r.ar.includes(p)) die(r.id, `not in the source: ${p}`);
    ar = o.pick.join("\n");
  }
  if (!ar && o.borrow) {
    if (!byId.get(o.borrow[0]).ar.includes(o.borrow[1])) die(r.id, "borrowed words not found");
    ar = o.borrow[1];
  }
  if (!ar) {
    const clean = arabic(r.ar);
    ar = o.ar ? tidyArabic(o.ar(clean)) : clean;
    if (o.ar && ar === clean) die(r.id, "the Arabic cut did nothing");
  }

  if (!quran) {
    // The Quran's text is locked; the rest gets its missing and wrong signs put right.
    const letters = (s) => s.replace(/[^\u0621-\u063A\u0641-\u064A]/g, "");
    const before = letters(ar);
    ar = vocalise(swapAll(r.id, ar, VOWELS[r.id] ?? [], "vowel correction"));
    if (letters(ar) !== before) die(r.id, "a vowel correction changed the letters");
  }

  const [trMain] = parts(r.tr, o.join);
  const [enMain, enNotes] = parts(r.en, o.join);
  let tr = quran?.tr ?? (kind === "guide" ? "" : (o.tr ?? sentence(uncount(latin(trMain)))));
  if (o.trFix) tr = swapAll(r.id, tr, o.trFix, "transliteration fix");
  if (LATIN[r.id]) tr = swapAll(r.id, tr, LATIN[r.id], "transliteration correction");
  if (o.trAdd) tr += "\n" + o.trAdd;
  let en = quran ? (o.from ? quran.en.replace(/^.*?"?(?=Our Lord)/s, "").replace(/"$/, "") : quran.en) : (o.en ?? sentence(uncount(english(enMain))));
  if (o.enFix) en = swapAll(r.id, en, o.enFix, "English fix");
  if (o.enAdd) en += "\n" + o.enAdd;
  tr = finish(tr);
  en = quran && !o.from ? en.replace(/[^.!?"\])]$/, "$&.") : finish(en);
  const notes = o.noNotes ? [] : enNotes.map((n) => finish(sentence(uncount(english(n))))).filter((n) => n.length > 3);
  const note = o.note === null ? "" : (o.note ?? (o.en || quran ? "" : notes.join(" ")));

  const item = { id: r.id, ch: r.ch, kind, name: o.name ?? "", ar, tr, en, rep: kind === "guide" ? 1 : (o.rep ?? (Number(r.rep) || 1)) };
  if (o.how) item.how = o.how;
  if (note) item.note = note;
  if (o.q) item.quran = o.q;
  if (o.links) item.quran = o.links.map((s) => [s, 1, 1]);
  // The recording reads the source's whole text; say so when we show less.
  if (o.clip) item.clip = o.clip;
  if (o.narrated !== false && kind === "say" && !quran && ar.length < arabic(r.ar).length * 0.75) item.narrated = true;
  if (o.evening) {
    const e = o.evening;
    item.evening = {
      name: e.name ?? item.name,
      ar: swapAll(r.id, ar, e.swap, "evening Arabic"),
      tr: e.tr ?? swapAll(r.id, tr, e.swapTr, "evening transliteration"),
      en: e.en ?? swapAll(r.id, en, e.swapEn, "evening English"),
      voice: e.voice ?? "morning",
    };
    if (e.clip) item.evening.clip = e.clip;
  }
  out.push(item);
}

const byName = (id) => out[Number(id) - 1].name;

const chapters = Object.entries(CHAPTERS)
  .map(([n, [title, topic, words]]) => {
    if (!TOPICS.some((t) => t[0] === topic)) die(`chapter ${n}`, `unknown topic ${topic}`);
    return { n: Number(n), title, ar: TITLES_AR[n], topic, words };
  })
  .sort((a, b) => a.n - b.n);

// One dua in a chapter goes by the chapter's title; several need names of their own.
for (const x of out) if (!x.name) {
  if (out.filter((y) => y.ch === x.ch).length > 1) die(x.id, "needs a name of its own");
  x.name = CHAPTERS[x.ch][0];
}

writeFileSync(at("../../lib/dua/data.json"), "[\n" + out.map((x) => JSON.stringify(x)).join(",\n") + "\n]\n");
writeFileSync(at("../../lib/dua/chapters.json"), JSON.stringify({ topics: TOPICS.map(([id, title]) => ({ id, title })), chapters }, null, 1) + "\n");
// The list a knowledgeable person can hold beside a printed Hisn al-Muslim.
const list = Object.entries(VOWELS).flatMap(([id, rows]) => rows.map(([wrong, right, why]) => `| ${id} | ${byName(id)} | ${wrong} | ${right} | ${why} |`));
const latinList = Object.entries(LATIN).flatMap(([id, rows]) => rows.map(([wrong, right]) => `| ${id} | ${wrong} | ${right} |`));
writeFileSync(
  at("../../docs/dua-corrections.md"),
  `# Corrections to the Hisn al-Muslim source text

Written by \`scripts/dua/build.mjs\` from \`scripts/dua/corrections.mjs\`. Not yet confirmed by a
knowledgeable person or against a printed copy. Numbers are the dua's own number in the app.
Besides these, the build writes out short vowels that a long vowel already implies, the sukun of
the article, and moves signs off a silent alif; it never changes one vowel into another.

## Arabic vowel signs (${list.length})

| No. | Dua | In the source | Corrected | Rests on |
|---|---|---|---|---|
${list.join("\n")}

## Transliteration (${latinList.length})

| No. | In the source | Corrected |
|---|---|---|
${latinList.join("\n")}
`,
);
console.log(`${out.length} items, ${chapters.length} chapters, ${out.filter((x) => x.kind === "say").length} to recite`);
