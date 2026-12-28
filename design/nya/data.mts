// Samlar Koranens text, tre betydelser, uttal och de tryckta sidorna till en packad fil. Kör: tsx design/nya/data.mts
import fs from "node:fs"; import zlib from "node:zlib"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { loadSurah } from "../../lib/quran/index"; import { loadPages } from "../../lib/quran/layout";
const H = path.dirname(fileURLToPath(import.meta.url)), R = path.join(H, "../../lib/quran/");
const J = (p: string) => JSON.parse(fs.readFileSync(R + p, "utf8"));
const text: string[][][] = []; let ord = 0;
for (let n = 1; n <= 114; n++) {
  const s = await loadSurah(n), sv = J(`translations/sv/${n}.json`), so = J(`translations/so/${n}.json`);
  if (sv.length !== s.ayat.length || so.length !== s.ayat.length) throw new Error("antal verser " + n);
  text.push(s.ayat.map((a, i) => { for (const w of a.words) { if (/\s/.test(w.uthmani)) throw new Error("mellanslag i ord " + n + ":" + a.number); ord++; } return [a.words.map((w) => w.uthmani).join(" "), a.translit ?? "", sv[i][0], a.translation, so[i][0]]; }));
}
const sidor = await loadPages(1, 604);
if (sidor.length !== 604) throw new Error("sidor");
fs.writeFileSync(H + "/koran.gz", zlib.gzipSync(JSON.stringify({ text, sidor }), { level: 9 }));
console.log("verser", text.flat().length, "ord", ord, "packat", (fs.statSync(H + "/koran.gz").size / 1e6).toFixed(2), "MB");
