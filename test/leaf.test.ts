import { test } from "node:test";
import assert from "node:assert/strict";
import { fromFold, onBack, pose, type Spine } from "../lib/quran/leaf";

const near = (a: number, b: number, what: string) => assert.ok(Math.abs(a - b) < 1e-6, `${what}: ${a} is not ${b}`);
const [W, H] = [370, 690];

for (const spine of [1, -1] as Spine[]) {
  test(`a turned leaf lies exactly on the other page (spine ${spine})`, () => {
    const p = pose(1, W, H, spine);
    for (const [x, y] of [[0, 0], [W, 0], [0, H], [W, H]] as [number, number][]) {
      const [sx, sy] = onBack(p, [x, y]);
      near(sx, x + spine * W, "x");
      near(sy, y, "y");
    }
  });

  test(`before it is turned nothing of its back is seen (spine ${spine})`, () => {
    const p = pose(0, W, H, spine);
    for (const c of [[0, 0], [W, 0], [0, H], [W, H]] as [number, number][]) assert.ok(fromFold(p, onBack(p, c), spine) <= 1e-6);
    for (const c of [[0, 0], [W, 0], [0, H], [W, H]] as [number, number][]) assert.ok(fromFold(p, c, spine) >= -1e-6, "the leaf is whole");
  });

  test(`the back is the leaf mirrored in the fold, and the paper never leaves the spine (spine ${spine})`, () => {
    for (let t = 0; t <= 1; t += 0.05) {
      const p = pose(t, W, H, spine);
      for (const q of [[0, 0], [W, 0], [0, H], [W, H], [120, 300]] as [number, number][]) {
        // The point of the leaf behind which this point of the back lies.
        const seen = onBack(p, [W - q[0], q[1]]);
        near(fromFold(p, seen, spine), -fromFold(p, q, spine), `t ${t}`);
      }
      const bound = spine === 1 ? W : 0;
      for (const y of [0, H]) assert.ok(fromFold(p, [bound, y], spine) >= -1e-6, `t ${t}: the spine holds`);
    }
  });
}
