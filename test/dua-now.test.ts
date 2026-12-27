import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { duaNow } from "../lib/dua/now";
import { prayerSlots } from "../lib/prayer-times";
import { CHAPTERS } from "../lib/dua";
import { boneArabic, foldArabic, foldLatin, searchDuas, searchMoments } from "../lib/dua/search";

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

/** The chapter of the first dua a search gives. */
const first = (q: string) => searchDuas(q)[0]?.ch;

test("the right dua comes first: into or out of, before or after", () => {
  const asked: [string, number][] = [
    ["lämna moskén", 14], ["ut ur moskén", 14], ["gå ut ur moskén", 14], ["på väg till moskén", 12],
    ["efter bönen", 25], ["efter bön", 25], ["efter salah", 25], ["adhkar efter bönen", 25],
    ["efter tvagning", 9], ["efter wudu", 9], ["efter adhan", 15], ["efter maten", 70],
    ["efter äta", 70], ["innan bönen", 16], ["innan jag äter", 69], ["när jag ätit", 70],
    ["dua efter mat", 70], ["bryta fastan", 68], ["resa hem", 105], ["komma hem från resa", 105],
    ["ny bil", 95], ["lämna toaletten", 7], ["gå ut från toaletten", 7], ["gå ut från badrummet", 7],
    ["mellan sujood", 20], ["sitta mellan sujud", 20], ["resa sig från ruku", 18], ["innan salam", 24],
    ["after eating", 70], ["after the prayer", 25], ["leaving the mosque", 14], ["leaving the toilet", 7],
    ["leaving bathroom", 7], ["between sujood", 20], ["rising from ruku", 18], ["after rain", 65],
    ["efter regn", 65], ["before sleep", 28], ["visiting graves", 60], ["jag är orolig", 34],
    ["kan inte sova", 28], ["before eating", 69], ["mardröm", 31], ["ånger", 44],
    ["angry", 82], ["åskväder", 62], ["flygplan", 95], ["driving", 95],
    ["toan", 6], ["jumma", 107], ["sick person", 49], ["sujood", 19],
    ["ruku", 17], ["rain", 64], ["new moon", 67], ["svart magi", 27],
    ["دعاء يوم عرفة", 119], ["دعاء عرفة", 119], ["كفارة المجلس", 85], ["دعاء ختم المجلس", 85],
    ["دعاء نزول المطر", 64], ["دعاء القلق", 30], ["دعاء الاستفتاح", 16], ["التشهد", 22],
    ["الصلاة الابراهيمية", 23], ["دعاء زيارة القبور", 60], ["دعاء زيارة المريض", 49], ["دعاء الرجوع من السفر", 105],
    ["دعاء الركوب", 95], ["دعاء ركوب الدابة", 95], ["دعاء رؤية الهلال", 67], ["دعاء الفزع", 126],
    ["دعاء هبوب الريح", 61], ["دعاء صلاة الاستخارة", 26], ["دعاء سجود التلاوة", 21], ["دعاء بين السجدتين", 20],
    ["دعاء المسافر", 96], ["دعاء المسافر للمقيم", 100], ["دعاء من استصعب عليه أمر", 43], ["دعاء قنوت الوتر", 32],
    ["دعاء الذهاب إلى المسجد", 12], ["دعاء لبس الثوب الجديد", 3], ["دعاء الضيف", 71], ["دعاء العطس", 77],
    ["دعاء للمتزوج", 79], ["دعاء الجماع", 81], ["دعاء قبل الجماع", 81], ["دعاء دخول السوق", 98],
    ["دعاء صياح الديك", 110], ["دعاء التعزية", 57], ["دعاء دفن الميت", 59], ["فضل التسبيح", 130],
    ["دعاء الدخول إلى المنزل", 11], ["دعاء الدخول للمسجد", 13], ["دعاء الخروج من الحمام", 7], ["دعاء الخروج من البيت", 10],
    ["دعاء لقاء العدو", 36], ["دعاء الظالم", 37], ["دعاء الأرق", 30], ["دعاء الحلم", 31],
    ["دعاء الرؤيا", 31], ["دعاء الصفا والمروة", 118], ["دعاء المولود", 47], ["دعاء الشفاء", 49],
    ["دعاء الالم", 124], ["أذكار الاستيقاظ من النوم", 1], ["دعاء الاستيقاظ من النوم", 1], ["دعاء النوم", 28],
    ["أذكار الأذان", 15], ["دعاء بعد الأذان", 15], ["دعاء بعد السلام", 25], ["اذكار بعد السلام من الصلاة", 25],
    ["komma hem", 11], ["kommer hem", 11], ["när jag kommer hem", 11], ["gå hem", 11], ["hem", 11],
    ["coming home", 11], ["return home", 11], ["arriving home", 11], ["get home", 11],
    ["going to the mosque", 12], ["going to bed", 28], ["going to sleep", 28], ["when someone sneezes", 77], ["someone died", 55],
    ["efter toaletten", 7], ["efter toa", 7], ["after the bathroom", 7], ["komma ut från toaletten", 7],
    ["efter ruku", 18], ["after ruku", 18], ["klä av mig", 5], ["ta av kläder", 5], ["taking off clothes", 5],
    ["klä på mig", 2], ["scared", 126], ["begrava", 59], ["bröllopsnatten", 80], ["starting prayer", 16],
    ["travel", 96], ["travel dua", 96], ["dua for travel", 96], ["before travel", 96], ["sleep", 28], ["food", 69], ["trip", 96],
    ["get in the car", 95], ["getting into the car", 95], ["bil", 95], ["start eating", 69], ["börja äta", 69], ["starta bönen", 16],
    ["دعاء خلع الملابس", 5], ["دعاء لبس الملابس", 2], ["coming home from travel", 105], ["coming back from travel", 105],
    ["när vi kommer hem", 11], ["åka hem", 105], ["resa mig från ruku", 18], ["put on new clothes", 3], ["going up a hill", 102],
    ["mat", 69], ["witr", 32], ["كابوس", 31], ["دعاء رمضان", 68], ["دعاء النكاح", 79], ["دعاء شرب اللبن", 72],
  ];
  const wrong = asked.filter(([q, ch]) => first(q) !== ch).map(([q, ch]) => `${q}: ${first(q)}, not ${ch}`);
  assert.deepEqual(wrong, []);
});

test("672 questions a reviewer asked still find the right dua first", () => {
  // Another search word can push out a question that worked. When a question
  // here breaks, it is the search that is wrong, not the list.
  const asked = JSON.parse(readFileSync(new URL("./fixtures/dua-questions.json", import.meta.url), "utf8")) as Record<string, number[]>;
  const wrong = Object.entries(asked).filter(([q, ok]) => !ok.includes(first(q)!)).map(([q, ok]) => `${q}: ${first(q)}, not ${ok}`);
  assert.deepEqual(wrong, []);
});

test("the nights the book has no dua for give none, not the wedding night", () => {
  for (const q of ["ليلة القدر", "دعاء ليلة القدر", "ليلة الجمعة", "laylatul qadr"]) assert.deepEqual(ids(q), [], q);
});

test("an Arabic search keeps its answers while the last word is typed", () => {
  for (const q of ["دعاء السف", "دعاء المط", "أذكار النو", "دعاء دخول المس"]) assert.ok(ids(q).length > 0, q);
});

test("every Arabic heading of the book leads to its own chapter", () => {
  // 4 and 101 use the same words as 3 and 100, turned round.
  const wrong = CHAPTERS.filter((c) => first(c.ar) !== c.n).map((c) => c.n);
  assert.deepEqual(wrong, [4, 101]);
});

test("the Quran's own spelling is found from a phone's", () => {
  assert.equal(boneArabic("ٱلسَّمَٰوَٰتِ"), boneArabic("السماوات"));
  assert.equal(boneArabic("ءَاتِنَا"), boneArabic("آتنا"));
  for (const [q, id] of [
    ["ربنا آتنا في الدنيا حسنة وفي الآخرة حسنة", 235], ["إن في خلق السماوات والأرض واختلاف الليل والنهار", 4], ["آمن الرسول بما أنزل إليه من ربه", 101], ["قل أعوذ برب الناس", 76],
    ["قل أعوذ برب الفلق", 76], ["وسع كرسيه السماوات والأرض", 71], ["لا تأخذه سنة ولا نوم", 71], ["من شر الوسواس الخناس", 76],
    ["ربنا اتنا", 235], ["الحمد لله", 1], ["إنا لله وإنا إليه راجعون", 154],
  ] as const) assert.ok(ids(q).includes(id), q);
  // الهم, worry, is not اللهم.
  assert.ok(ids("دعاء الهم").length < 10);
});

test("what is no question finds nothing", () => {
  for (const q of ["asdfgh", "qwerty", "zzz", "ققققق", "12345", "ikea", "pizza", "fotboll", "window", "laylatul qadr", "كرة القدم", "بيتزا", "???", "-"]) assert.deepEqual(ids(q), [], q);
  assert.equal(ids("77")[0], 77);
});

test("search: words that only look alike without their dots do not answer for each other", () => {
  const first = (q: string) => searchDuas(q)[0]?.ch;
  assert.equal(first("klar med bönen"), 25); // not "klär", getting dressed
  assert.equal(first("klar med maten"), 70);
  assert.equal(first("klär på mig"), 2);
  assert.equal(first("resa med bil"), 96);
  for (const q of ["door", "dörr", "dörren", "lock the door"]) assert.equal(first(q), 132, q); // not "dör", the dying
  assert.ok([51, 54, 55].includes(first("någon dör")!));
  assert.equal(first("raining"), 64);
  assert.equal(first("get up"), 1);
  for (const q of ["get up from ruku", "getting up from ruku", "when i get up from ruku", "get up from bowing", "got up from the ruku"]) assert.equal(first(q), 18, q);
  assert.equal(first("getting up from sujood"), 20);
  for (const q of ["svårt", "det är svårt", "svår tenta", "en svår situation"]) assert.equal(first(q), 43, q);
  for (const [q, ch] of [["han är svårt sjuk", 49], ["svår sjukdom", 49], ["svår smärta", 124], ["svår sorg", 34], ["svår mardröm", 31], ["svår storm", 61], ["svår skuld", 41], ["difficult boss", 36], ["han är sjuk", 49]] as const) assert.equal(first(q), ch, q);
  // The dua for what is difficult is never lost beside another subject.
  for (const q of ["difficult to focus in prayer", "svår sorg", "han är svårt sjuk"]) assert.ok(searchDuas(q).some((d) => d.ch === 43), q);
  for (const q of ["a difficult thing", "svår person", "difficult person", "svårt val", "svårt prov i skolan"]) assert.equal(first(q), 43, q);
  assert.equal(first("bossen"), 36);
  assert.equal(first("när något går fel"), 46);
  for (const q of ["svart magi", "svart"]) assert.notEqual(first(q), 43, q);
});

test("search: a new word that folds to another chapter's word has to be looked at first", () => {
  const spelt = new Map<string, Map<string, Set<number>>>();
  for (const c of CHAPTERS)
    for (const w of `${c.title} ${c.words}`.toLowerCase().split(/[^\p{L}\p{M}]+/u)) {
      if (!/^\p{Script=Latin}/u.test(w)) continue;
      const of = spelt.get(foldLatin(w)) ?? new Map<string, Set<number>>();
      spelt.set(foldLatin(w), of.set(w, (of.get(w) ?? new Set<number>()).add(c.n)));
    }
  const alike = [...spelt.values()]
    .filter((of) => of.size > 1 && new Set([...of.values()].map((s) => [...s].join())).size > 1)
    .map((of) => [...of.keys()].sort().join(" "))
    .sort();
  // Looked at 2026-12-27: small words, or the same meaning, or both fit.
  assert.deepEqual(alike, ["anger ånger", "be by", "dead death", "eye i", "eyes is", "mat mätt", "of off", "to too"]);
});
