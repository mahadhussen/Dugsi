// What the screen claims about the vowels must be what was done.
import { test } from "node:test";
import assert from "node:assert/strict";
import { vowelResultLine, vowelStatusLine } from "../lib/listen/vowel-note";

const line = (sound: number, written: number, none: number, device: "webgpu" | "wasm" | null = "webgpu") =>
  vowelResultLine({ sound, written, none }, device);

test("judged by the browser's speech service: no claim that vowels were checked", () => {
  const r = line(0, 0, 29, null)!;
  assert.match(r.text, /were not checked/);
  assert.equal(r.short, true);
  assert.match(vowelStatusLine(false, { status: "ready", percent: 100, device: "webgpu" })!, /not checked/, "not even with the vowel model ready");
});

test("every vowel checked against the sound, and where", () => {
  assert.deepEqual(line(29, 0, 0), { text: "Vowels checked against the sound, on your graphics chip (WebGPU).", short: false });
  assert.match(line(29, 0, 0, "wasm")!.text, /on your processor \(WebAssembly\)\./);
});

test("a part never judged is said in the open, with how many words", () => {
  const r = line(20, 8, 1)!;
  assert.equal(r.short, true);
  assert.match(r.text, /^Vowels of 20 of 29 words checked against the sound/);
  assert.match(r.text, /Vowels of 8 words compared only with what the listening model wrote/);
  assert.match(r.text, /Vowels of 1 word not checked\.$/);
});

test("a phone, without the vowel model: compared with the writing, said plainly", () => {
  const r = line(0, 29, 0, null)!;
  assert.equal(r.short, false);
  assert.doesNotMatch(r.text, /against the sound/);
  assert.equal(line(0, 0, 0), null);
});

test("the status line names the device", () => {
  assert.match(vowelStatusLine(true, { status: "ready", percent: 100, device: "webgpu" })!, /WebGPU/);
  assert.match(vowelStatusLine(true, { status: "ready", percent: 100, device: "wasm" })!, /WebAssembly.*slow/);
  assert.doesNotMatch(vowelStatusLine(true, null)!, /against the sound/);
  assert.equal(vowelStatusLine(true, { status: "idle", percent: 0, device: null }), null);
});
