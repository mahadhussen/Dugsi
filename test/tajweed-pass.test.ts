import assert from "node:assert/strict";
import { test } from "node:test";
import { tajweedEar } from "../lib/listen/tajweed-model";
import { TajweedPass } from "../lib/listen/tajweed-pass";

test("a piece whose sound was let go while the model downloaded is not waited for", (t) => {
  t.mock.method(tajweedEar, "supported", () => true);
  tajweedEar.status = "loading";
  t.after(() => tajweedEar.unload());
  const pass = new TajweedPass([], 2);
  const piece = new Float32Array(9 * 16000);
  // Six minutes heard before the listening model placed any of it.
  for (let id = 0; id < 40; id++) pass.hear(id, piece);
  for (let id = 0; id < 40; id++) pass.add(id);
  assert.equal(pass.waiting, 33, "five minutes of it are kept");
  const { jobs } = pass as unknown as { jobs: { id: number; audio: Float32Array | null }[] };
  assert.ok(jobs.every((j) => j.audio), "each has its sound");
  assert.equal(jobs[0].id, 7, "the oldest went");
});
