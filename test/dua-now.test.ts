import { test } from "node:test";
import assert from "node:assert/strict";
import { duaNow } from "../lib/dua/now";
import { prayerSlots } from "../lib/prayer-times";
import { foldArabic, foldLatin, searchDuas, searchMoments } from "../lib/dua/search";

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

test("in summer the short night is Isha until Fajr, and the long afternoon is Dhuhr", () => {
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

test("the nights the clocks change lose no day", () => {
  for (const [now, next] of [["2026-03-28T23:30:00+01:00", "2026-03-29"], ["2026-10-24T23:30:00+02:00", "2026-10-25"], ["2026-03-30T00:30:00+02:00", "2026-03-30"], ["2026-10-26T00:15:00+01:00", "2026-10-26"]]) {
    const fajr = prayerSlots(new Date(`${next}T12:00:00Z`))[0].time;
    const n = duaNow(new Date(now));
    assert.equal(n.period, "isha", now);
    assert.equal(n.moments[0], "sleep", now);
    assert.equal(n.until.getTime(), fajr.getTime() - 60 * 60_000, now);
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

test("search knows the times of day and the names people use", () => {
  for (const [q, id] of [["dua efter duhur", "after-dhuhr"], ["duhur", "after-dhuhr"], ["zuhr", "after-dhuhr"], ["efter middag", "after-dhuhr"], ["after dhuhr", "after-dhuhr"], ["efter fajr", "after-fajr"], ["morgon", "morning"], ["kväll", "evening"], ["أذكار الصباح", "morning"], ["المساء", "evening"], ["بعد الظهر", "after-dhuhr"], ["sova", "sleep"]] as const) {
    assert.ok(searchMoments(q).some((m) => m.id === id), q);
    assert.ok(ids(q).length > 0, q);
  }
  for (const q of ["resa", "xyzzy", "dua", ""]) assert.equal(searchMoments(q).length, 0, q);
  for (const [q, id] of [["ayat ul kursi", 71], ["آية الكرسي", 71], ["auzubillah", 138], ["audhubillah", 138], ["tahajjud", 32], ["onda ögat", 146], ["föräldrar", 145], ["astaghfirullah wa atubu ilaih", 96], ["سيد الاستغفار", 79]] as const) assert.ok(ids(q).includes(id), q);
});

test("everyday questions find something, whatever the language", () => {
  const asked = `morgonadhkar kvällsadhkar resedua kvällsdua|bryta fastan|före maten|efter maten|innan maten|nyser|när jag nyser|nysning|jag är ledsen|jag är orolig|jag är arg|rädd|mardröm|kan inte sova|gå på toaletten|gå in i moskén|lämna hemmet|komma hem|ny bil|åka bil|flyga|resa till mecka|regnar|åska|det blåser|sjuk vän|besöka sjuk|huvudvärk|magont|onda ögat|barn|nyfödd|gifta sig|bröllop|föräldrar|förlåtelse|ånger|skuld|låna pengar|prov|tenta|arbetsintervju|begravning|gravplats|någon har dött|sorg|tack|vakna|sova|godnatt|kläder|nya kläder|spegel?|tvagning|wudu|böneutrop|adhan|efter bönen|sujud|ruku|witr|qunut|istikhara|hajj|umrah|arafat|safa marwa|slakt|hund|tupp|marknad|affären|gäst|dricka|frukt|dajjal|jinn|shaytan|waswas|svartsjuka?|morning adhkar|evening adhkar|before sleeping|waking up|anxiety|depression|stress|exam|sick|headache|travel dua|entering the house|leaving the house|entering mosque|bathroom|eating|after eating|breaking fast|rain|thunder|wind|anger|fear|nightmare|debt|forgiveness|parents|newborn|wedding|funeral|graves|sneezing|new moon|good news|protection|evil eye|دعاء السفر|السفر|المطر|دعاء المطر|دعاء النوم|أذكار النوم|دعاء الاستيقاظ|دعاء دخول المسجد|دعاء الخروج من المنزل|دعاء دخول الحمام|دعاء الطعام|قبل الأكل|بعد الأكل|دعاء الاستخارة|دعاء القنوت|دعاء الهم والحزن|دعاء الكرب|دعاء المريض|دعاء الميت|دعاء للميت|الاستغفار|التوبة|أذكار المساء|أذكار بعد الصلاة|دعاء الريح|الرعد|دعاء الغضب|العطاس|الزواج|العين|دعاء الافطار|الأذان|الوضوء|سبحان الله|الحمد لله|أعوذ بالله`
    .replace(/morgonadhkar kvällsadhkar resedua kvällsdua/, "morgonadhkar|kvällsadhkar|resedua|kvällsdua")
    .split("|")
    .filter((q) => !q.endsWith("?")); // no dua in the book speaks of these
  const none = asked.filter((q) => ids(q).length === 0);
  assert.deepEqual(none, []);
  // A search must also choose: only the vaguest words may give half the book.
  for (const q of asked) assert.ok(ids(q).length < 130, `${q}: ${ids(q).length}`);
  for (const [q, id] of [["دعاء السفر", 207], ["bryta fastan", 176], ["före maten", 178], ["nyser", 188], ["المطر", 172], ["morgonadhkar", 77], ["resedua", 207], ["دعاء الخروج من المنزل", 16], ["sick", 147]] as const) assert.ok(ids(q).slice(0, 12).includes(id), `${q}: ${ids(q)}`);
  for (const q of ["xyzzy", "kvantfysik", "برمجة"]) assert.equal(ids(q).length, 0, q);
});
