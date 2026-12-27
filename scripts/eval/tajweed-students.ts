// The 159 students of the QDAT bench (the end of 5:109, an expert's counts)
// against what the app showed them. Every slip counts, also those in
// recordings and at places the ear gave no verdict on.
//
//   npx tsx scripts/eval/tajweed-app.ts --json out.json $(for i in …; do echo .eval/qdat/$i.f32:5:109-109; done)
//   npx tsx scripts/eval/tajweed-students.ts out.json .eval/qdat/facit.json
import { readFileSync } from "node:fs";

type Truth = Record<string, (string | number)[]>;
interface Take {
  places: { at: string; rule: string }[];
  remarks: { at: string; rule: string; word: string }[];
}
const takes = JSON.parse(readFileSync(process.argv[2], "utf8")) as Take[];
const truth = JSON.parse(readFileSync(process.argv[3], "utf8")) as Truth;
const n = (k: string, i: number) => Number(truth[k][i]);

/** Per rule: its word in the verse, and whether the expert heard a slip there
 *  (null: neither clearly right nor clearly wrong). */
const RULES: Record<string, { word: number; slip: (i: number) => boolean | null }> = {
  madd_munfasil: { word: 11, slip: (i) => (n("separate_madd", i) <= 2 ? true : n("separate_madd", i) >= 4 ? false : null) },
  qalqalah: { word: 15, slip: (i) => n("qalqalah", i) === 0 },
  ikhfa: { word: 13, slip: (i) => n("noon_mokhfah_len", i) === 0 },
  madd_natural: { word: 8, slip: (i) => n("qalo_alif_len", i) < 2 || n("qalo_waw_len", i) < 2 },
};
const table: Record<string, Record<string, number>> = {};
const rest: string[] = [];
takes.forEach((t, i) => {
  for (const [rule, r] of Object.entries(RULES)) {
    const row = (table[rule] ??= { slips: 0, caught: 0, "slips judged": 0, right: 0, "right judged": 0, "false": 0, "remark at 3 counts": 0 });
    const at = `109:${r.word}`;
    const judged = t.places.some((p) => p.at === at && p.rule === rule);
    const remark = t.remarks.some((p) => p.at === at && p.rule === rule);
    const slip = r.slip(i);
    if (slip === null) row["remark at 3 counts"] += +remark;
    else if (slip) (row.slips++, (row.caught += +remark), (row["slips judged"] += +judged));
    else (row.right++, (row.false += +remark), (row["right judged"] += +judged));
  }
  for (const p of t.remarks) if (RULES[p.rule]?.word !== Number(p.at.split(":")[1])) rest.push(`${i} ${p.at} ${p.word} ${p.rule}`);
});
console.log(`${takes.length} students, ${takes.filter((t) => !t.places.length).length} without any tajweed verdict`);
console.table(table);
console.log("remarks elsewhere, where the expert marked nothing:", rest.length, rest.join("; "));
