import { test } from "node:test";
import assert from "node:assert/strict";
import { duaNow } from "../lib/dua/now";
import { prayerSlots } from "../lib/prayer-times";
import { foldArabic, foldLatin, searchDuas } from "../lib/dua/search";

const winter = (t: string) => new Date(`2026-12-27T${t}:00+01:00`);
const summer = (t: string, day = "21") => new Date(`2026-06-${day}T${t}:00+02:00`);

test("a winter day in Gothenburg, hour by hour", () => {
  const first = (t: string) => duaNow(winter(t)).moments[0];
  // Fajr is at 06:27 this day; the hour before it is for waking up.
  assert.equal(first("05:00"), "sleep");
  assert.equal(first("05:45"), "waking");
  assert.equal(first("07:00"), "morning");
  assert.equal(first("10:00"), "morning");
  assert.equal(first("12:30"), "after-dhuhr");
  assert.equal(first("14:00"), "evening");
  assert.ok(duaNow(winter("14:00")).moments.includes("after-asr"));
  assert.equal(first("16:00"), "after-maghrib");
  assert.equal(first("18:30"), "after-isha");
  assert.equal(first("22:00"), "sleep");
});

test("in summer, when Isha falls after midnight, the night is still the night", () => {
  const isha = prayerSlots(summer("12:00", "20")).find((s) => s.key === "isha")!.time;
  assert.equal(duaNow(new Date(isha.getTime() + 60_000)).period, "isha");
  assert.equal(duaNow(new Date(isha.getTime() - 60_000)).period, "maghrib");
  assert.equal(duaNow(summer("15:00")).period, "dhuhr");
});

test("it changes exactly at the prayer, and says when it changes next", () => {
  for (const day of ["2026-01-15", "2026-03-29", "2026-06-21", "2026-10-25", "2026-12-27"]) {
    for (const s of prayerSlots(new Date(`${day}T12:00:00Z`))) {
      assert.equal(duaNow(s.time).period, s.key, `${day} ${s.key}`);
      assert.notEqual(duaNow(new Date(s.time.getTime() - 1000)).period, s.key, `${day} before ${s.key}`);
    }
  }
});

test("every minute of a year has an answer, and it always moves forward", () => {
  for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2027, 0, 1); t += 97 * 60_000) {
    const n = duaNow(new Date(t));
    assert.ok(n.moments.length > 0);
    assert.ok(n.until.getTime() > t, new Date(t).toISOString());
  }
});

const ids = (q: string) => searchDuas(q).map((d) => d.id);

test("search finds a dua however it is written", () => {
  assert.equal(foldLatin("Subhaan Allaah"), foldLatin("subhan allah"));
  assert.equal(foldArabic("أَعُوذُ بِاللَّهِ"), "اعوذ بالله");
  assert.ok(ids("أعوذ بالله").includes(193));
  for (const q of ["ayat al kursi", "Ayatul kursi", "kursi"]) assert.ok(ids(q).slice(0, 4).includes(71), q);
  for (const q of ["alhamdulillah", "subhanallah", "la ilaha illallah", "istighfar"]) assert.ok(ids(q).length > 3, q);
});

test("search understands everyday words in English and Swedish", () => {
  for (const [q, id] of [["travel", 207], ["resa", 207], ["resan", 207], ["dua for travelling", 207], ["mat", 178], ["efter maten", 180], ["sova", 102], ["ångest", 122], ["angest", 122], ["skuld", 136], ["istikhara", 74], ["regn", 172], ["toalett", 10], ["debt", 136]] as const) {
    assert.ok(ids(q).includes(id), q);
  }
  assert.deepEqual(ids("xyzzy"), []);
  assert.equal(ids("  ").length, 267);
});
