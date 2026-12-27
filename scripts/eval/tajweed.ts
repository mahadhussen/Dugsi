// The tajweed ear on real audio, with the app's own mel, model file and judge
// (onnxruntime-node instead of the browser's runtime).
//
//   npx tsx scripts/eval/tajweed.ts [--munfasil 2|4] [--json out.json] <what> ...
//     file:surah:from[-to][:first word]   any audio ffmpeg reads
//     directory                           everyayah's names, SSSVVV.mp3, or
//                                         mp3quran.net's, SSS.mp3 with its
//                                         verse times (ayat_timing) in SSS.json
//
// Each file is judged on its own as one breath group of known words: this
// measures the ear, not the app; scripts/eval/tajweed-app.ts measures the app. Setup as scripts/eval/vowels.ts.
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { TAJWEED_MODEL } from "../../lib/listen/tajweed-model";
import { loadSurah } from "../../lib/quran";
import { readSoundWords } from "../../test/support/sounds";
import { judgeSound, type SoundHearing } from "../../lib/tajweed/judge";
import { HELD_BACK } from "../../lib/tajweed/limits";
import type { SoundWord } from "../../lib/tajweed/sound-text";
import { listener, pcm, RATE } from "./ear";

const arg = (n: string) => (process.argv.includes(`--${n}`) ? process.argv[process.argv.indexOf(`--${n}`) + 1] : null);

interface Clip {
  file: string;
  surah: number;
  from: number;
  to: number;
  word: number;
  /** Seconds of the file, when it holds more than this clip. */
  part?: [number, number];
}
interface VerseTime {
  ayah: number;
  start_time: number;
  end_time: number;
}
function clipsOf(what: string): Clip[] {
  if (existsSync(what) && statSync(what).isDirectory()) {
    const whole = readdirSync(what).filter((f) => /^\d{3}\.json$/.test(f) && existsSync(join(what, f.replace("json", "mp3"))));
    if (whole.length)
      return whole.sort().flatMap((f) =>
        (JSON.parse(readFileSync(join(what, f), "utf8")) as VerseTime[])
          .filter((t) => t.ayah > 0 && t.end_time > t.start_time)
          .map((t) => ({ file: join(what, f.replace("json", "mp3")), surah: +f.slice(0, 3), from: t.ayah, to: t.ayah, word: 0, part: [t.start_time / 1000, t.end_time / 1000] as [number, number] })),
      );
    return readdirSync(what)
      .filter((f) => /^\d{6}\./.test(f) && +f.slice(3, 6) > 0)
      .sort()
      .map((f) => ({ file: join(what, f), surah: +f.slice(0, 3), from: +f.slice(3, 6), to: +f.slice(3, 6), word: 0 }));
  }
  const [file, surah, range, word] = what.split(":");
  const [from, to] = range.split("-").map(Number);
  return [{ file, surah: +surah, from, to: to ?? from, word: +(word ?? 0) }];
}

async function main() {
  const munfasil = arg("munfasil") === "2" ? 2 : 4;
  const listen = await listener();
  const tally: Record<string, { places: number; broken: number }> = {};
  const report: unknown[] = [];
  let seconds = 0;
  let left = 0;
  let open: { file: string; audio: Float32Array } = { file: "", audio: new Float32Array(0) };
  const args = process.argv.slice(2).filter((a, i, all) => !a.startsWith("--") && !all[i - 1]?.startsWith("--"));
  for (const c of args.flatMap(clipsOf)) {
    const words = (readSoundWords(c.surah, (await loadSurah(c.surah)).ayat.slice(c.from - 1, c.to))).slice(c.word).filter((w): w is SoundWord => !!w);
    if (c.file !== open.file) open = { file: c.file, audio: pcm(c.file) };
    const audio = c.part ? open.audio.slice(Math.round(c.part[0] * RATE), Math.round(c.part[1] * RATE)) : open.audio;
    seconds += audio.length / RATE;
    const r: SoundHearing | null =
      words.length && audio.length <= TAJWEED_MODEL.maxSeconds * RATE ? judgeSound(await listen(audio), words, { munfasil }) : null;
    if (!r) left++;
    for (const j of r?.judged ?? []) {
      const t = (tally[j.rule] ??= { places: 0, broken: 0 });
      t.places++;
      if (j.broken) t.broken++;
    }
    report.push({ file: c.file.split("/").slice(-2).join("/"), surah: c.surah, from: c.from, count: r?.count ?? null, difference: r?.difference ?? null, heard: r?.heard ?? null, judged: r?.judged ?? null, vowels: r?.vowels ?? null });
  }
  console.log(`${report.length} clips, ${(seconds / 60).toFixed(1)} min, ${left} not judged`);
  console.table(Object.fromEntries(Object.entries(tally).map(([k, t]) => [k + (HELD_BACK.has(k as never) ? " (held back)" : ""), { ...t, percent: +((100 * t.broken) / t.places).toFixed(2) }])));
  if (arg("json")) writeFileSync(arg("json")!, JSON.stringify(report));
}
void main();
