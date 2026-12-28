import { test } from "node:test";
import assert from "node:assert/strict";
import { applyFilter, readFilter, writeFilter, type DuaFilter } from "../lib/dua/filter";
import { TOPICS, chapterOf } from "../lib/dua";
import { MOMENTS } from "../lib/dua/moments";
import { skyAt } from "../lib/sky";
import { claimSound } from "../lib/sound-focus";
import { countDay } from "../lib/dua/counts";
import { prayerSlots } from "../lib/prayer-times";

const read = (q: string) => readFilter(new URLSearchParams(q));

test("every view survives a trip through the address", () => {
  const views: DuaFilter["scope"][] = [
    { kind: "now" },
    { kind: "saved" },
    { kind: "all" },
    { kind: "one", id: 122 },
    ...MOMENTS.map((m) => ({ kind: "moment" as const, id: m.id })),
    ...TOPICS.map((t) => ({ kind: "topic" as const, id: t.id })),
  ];
  for (const scope of views)
    for (const q of ["", "resa & sömn"]) {
      const f = { scope, q, short: q !== "", quran: q === "" };
      assert.deepEqual(read(writeFilter(f)), f);
    }
});

test("a broken address falls back to right now", () => {
  for (const q of ["m=bogus", "t=x", "d=999", "d=0", "d=abc", ""]) assert.deepEqual(read(q).scope, { kind: "now" }, q);
});

test("right now follows the moment, and a filter only ever takes away", () => {
  const ids = (q: string, saved: number[] = []) => applyFilter(read(q), "after-dhuhr", saved).map((d) => d.id);
  assert.deepEqual(ids(""), [66, 67, 68, 69, 70, 71]);
  assert.deepEqual(ids("quran=1"), [70, 71]);
  assert.deepEqual(ids("saved=1", [200, 5]), [200, 5]);
  assert.equal(ids("all=1").length, 267);
  assert.ok(ids("all=1&short=1").length > 30);
  // A search looks everywhere, whichever moment was open.
  assert.ok(ids("m=sleep&q=travel").includes(207));
  for (const t of TOPICS) for (const d of applyFilter(read(`t=${t.id}`), "sleep", [])) assert.equal(chapterOf(d).topic, t.id);
  const all = TOPICS.flatMap((t) => ids(`t=${t.id}`));
  assert.equal(new Set(all).size, 267, "every dua can be reached by topic");
});

test("the sky: day exactly between sunrise and sunset, halfway at noon, lighter by day than by night", () => {
  const check = (day: string) => {
    const slots = prayerSlots(new Date(`${day}T12:00:00Z`));
    const at = (k: string, min = 0) => skyAt(new Date(slots.find((s) => s.key === k)!.time.getTime() + min * 60_000));
    assert.ok(!at("sunrise", -20).day && at("sunrise", 20).day, day);
    assert.ok(at("maghrib", -20).day && !at("maghrib", 20).day, day);
    // Halfway across at noon, whatever the length of the day, and always on its way forward.
    assert.ok(Math.abs(at("dhuhr").way - 0.5) < 0.03, `${day} ${at("dhuhr").way}`);
    assert.ok(at("sunrise", 20).way < at("dhuhr").way && at("dhuhr").way < at("asr").way && at("asr").way < at("maghrib", -20).way, day);
    assert.ok(at("maghrib", 20).way < at("fajr").way && at("fajr").way < 1, day);
    // White words lie on the top half of the sky at every hour: 4.5 to 1 there.
    for (let m = 0; m < 1440; m += 10) {
      const top = skyAt(new Date(slots[0].time.getTime() + m * 60_000)).shade[0];
      const lin = top.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
      const l = 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
      assert.ok(1.05 / (l + 0.05) >= 4.5, `${day} +${m}`);
    }
  };
  for (const day of ["2026-03-20", "2026-06-21", "2026-09-22", "2026-12-21"]) check(day);
});

test("only one voice at a time", () => {
  const log: string[] = [];
  const a = () => log.push("a");
  const b = () => log.push("b");
  claimSound(a);
  claimSound(a);
  assert.deepEqual(log, []);
  claimSound(b);
  assert.deepEqual(log, ["a"]);
});

test("adhkar said after midnight count to the evening before", () => {
  assert.equal(countDay(new Date(2026, 11, 28, 1, 30)), "2026-12-27");
  assert.equal(countDay(new Date(2026, 11, 28, 3, 0)), "2026-12-28");
});
