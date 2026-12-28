// Buntar app.js. Appens stora datafiler per sura lämnas tomma här, de ligger i koran.gz.
import { createRequire } from "node:module"; import path from "node:path"; import { fileURLToPath } from "node:url";
const H = path.dirname(fileURLToPath(import.meta.url)), R = path.join(H, "../.."), { buildSync, build } = createRequire(R + "/node_modules/")("esbuild");
const tomma = { name: "tomma", setup(b) { b.onLoad({ filter: /lib\/quran\/(data|rules|layout|translations\/\w+)\/(\d+|pages-\d+)\.json$/ }, (a) => (/rules\/1\.json|data\/1\.json/.test(a.path) ? undefined : { contents: "null", loader: "json" })); } };
const r = await build({ entryPoints: [H + "/app.js"], bundle: true, minify: true, charset: "utf8", format: "iife", target: "es2022", alias: { "@": R }, plugins: [tomma], write: false, logLevel: "warning" });
process.stdout.write(r.outputFiles[0].text);
