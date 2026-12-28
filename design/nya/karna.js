// Allt som är sant: tider, text, sökning, duor, ljud. Inget utseende.
import { SURAHS } from "@/lib/quran/index";
import { matchSurahs, parseGoto, namedVerses } from "@/lib/quran/search";
import { pageOf } from "@/lib/quran/layout";
import { prayerSlots, nextPrayer, formatTime } from "@/lib/prayer-times";
import { MOMENTS } from "@/lib/dua/moments";
import { duaNow } from "@/lib/dua/now";
import { DUAS, CHAPTERS, TOPICS, getDua, textOf } from "@/lib/dua/index";
import { RECITERS } from "@/lib/audio-quran";
export { SURAHS, pageOf, formatTime, MOMENTS, DUAS, CHAPTERS, TOPICS, getDua, textOf, RECITERS };

// ---- klockan (går att flytta i proven med ?tid=HH:MM) ----
let flytt = 0;
const gbg = (d) => { const [h, m] = formatTime(d).split(":").map(Number); return h * 60 + m; };
export const nu = () => new Date(Date.now() + flytt);
export function sattTid(hhmm) { if (!hhmm) { flytt = 0; return; } const [h, m] = hhmm.split(":").map(Number); flytt = 0; flytt = (h * 60 + m - gbg(new Date())) * 60000; }
const q = new URLSearchParams(location.search).get("tid"); if (q && /^\d\d:\d\d$/.test(q)) sattTid(q);

export const BONNAMN = { fajr: "Fajr", sunrise: ["Soluppgång", "Sunrise"], dhuhr: "Dhuhr", asr: "Asr", maghrib: "Maghrib", isha: "Isha" };
export const tider = (d = nu()) => prayerSlots(d).map((s) => ({ key: s.key, bon: s.isPrayer, nar: s.time, tid: formatTime(s.time), min: gbg(s.time) }));
export function nasta() {
  const n = nextPrayer(nu()), om = Math.max(1, Math.ceil(n.msUntil / 60000)), h = Math.floor(om / 60), m = om % 60;
  return { key: n.slot.key, tid: formatTime(n.slot.time), imorgon: !!n.tomorrow, h, m };
}
export const stunder = () => duaNow(nu()).moments;

// ---- himlen ----
const klamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const FARG = { natt: [[9,24,38],[16,42,58],[28,66,78]], gryning: [[24,48,74],[74,94,116],[188,152,134]], uppgang: [[30,76,102],[72,110,126],[232,196,154]], dag: [[20,78,110],[50,108,134],[142,186,194]], kvall: [[26,78,106],[82,118,130],[206,176,136]], nedgang: [[30,58,88],[110,98,108],[212,146,104]], skymning: [[16,36,60],[48,66,92],[128,104,112]] };
export function himmel() {
  const t = Object.fromEntries(tider().map((x) => [x.key, x.min])), m = gbg(nu());
  const P = [[0, "natt"], [t.fajr - 20, "natt"], [t.fajr + (t.sunrise - t.fajr) * 0.55, "gryning"], [t.sunrise + 5, "uppgang"], [t.sunrise + (t.dhuhr - t.sunrise) * 0.5, "dag"], [t.dhuhr + (t.asr - t.dhuhr) * 0.5, "dag"], [t.asr + (t.maghrib - t.asr) * 0.4, "kvall"], [t.maghrib - 5, "nedgang"], [t.maghrib + (t.isha - t.maghrib) * 0.5, "skymning"], [t.isha, "natt"], [1441, "natt"]];
  let i = 0; while (i < P.length - 2 && m >= P[i + 1][0]) i++;
  const u = klamp((m - P[i][0]) / Math.max(1, P[i + 1][0] - P[i][0]));
  const farger = FARG[P[i][1]].map((c, j) => c.map((v, k) => Math.round(v + (FARG[P[i + 1][1]][j][k] - v) * u)));
  const sol = m >= t.sunrise && m <= t.maghrib, langd = 1440 - t.maghrib + t.sunrise;
  const x = sol ? (m - t.sunrise) / (t.maghrib - t.sunrise) : (m > t.maghrib ? m - t.maghrib : m + 1440 - t.maghrib) / langd;
  return { farger, sol, x };
}
/** Var på dagen vi är mellan Fajr och Isha, 0 till 1, och bönernas platser på samma linje. */
export function dagen() { const t = tider(), a = t[0].min, b = t[5].min, p = (m) => klamp((m - a) / (b - a)); return { nu: p(gbg(nu())), punkter: t.filter((x) => x.bon).map((x) => ({ key: x.key, x: p(x.min) })) }; }

// ---- Koranen ----
let K = null;
export const koran = () => K;
export const redo = (async () => {
  const b = Uint8Array.from(atob(document.getElementById("d-koran").textContent), (c) => c.charCodeAt(0));
  K = JSON.parse(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).text());
})();
const BET = { sv: 2, en: 3, so: 4 };
export const vers = (s, a) => { const v = K.text[s - 1][a - 1]; return { ord: v[0].split(" "), uttal: v[1].replace(/AA/g, "ʿ"), bet: (l) => (BET[l] ? v[BET[l]] : "") }; };
export const antal = (s) => SURAHS[s - 1].ayahCount;
export const namn = (s) => SURAHS[s - 1].name;
const vik = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
export function sok(fraga, sprak) {
  const f = fraga.trim(); if (!f) return null;
  const platser = [...parseGoto(f).filter((g) => g.type !== "surah"), ...namedVerses(f).map((n) => ({ type: "namn", ...n }))];
  const suror = /^\d+$/.test(f) ? SURAHS.filter((s) => s.id === +f) : matchSurahs(f);
  const verser = []; const n = vik(f);
  if (K && n.length >= 3 && !/\d/.test(n)) { const i = BET[sprak] ?? 2; for (let s = 1; s <= 114 && verser.length < 20; s++) for (let a = 1; a <= antal(s) && verser.length < 20; a++) { const t = K.text[s - 1][a - 1][i]; const p = vik(t).indexOf(n); if (p >= 0) verser.push({ surah: s, ayah: a, t, p, l: n.length }); } }
  return { platser, suror, verser };
}

// ---- ljud: ett enda element, som telefonen låter spela efter första trycket ----
const LJUD = JSON.parse(document.getElementById("d-ljud").textContent); let el = null, tur = 0;
export const harLjud = (s, a) => !!LJUD[`${s}:${a}`];
export function tyst() { tur++; if (el) { el.pause(); el.onended = el.onerror = null; } }
/** Spelar en lista av [sura, vers]. pa: { vers(s,a), slut(), fel() } */
export function spela(lista, pa) {
  tyst(); const min = tur; el = el || new Audio(); let k = 0;
  const kor = () => {
    if (min !== tur) return; if (k >= lista.length) { pa.slut(); return; }
    const [s, a] = lista[k++], src = LJUD[`${s}:${a}`]; if (!src) { pa.fel(); return; }
    el.src = src; pa.vers(s, a); el.onended = () => min === tur && kor(); el.onerror = () => min === tur && pa.fel(); el.play().catch(() => min === tur && pa.fel());
  }; kor();
}
/** Visar hur en övning ser ut: orden tänds i läsfart. Lyssnar inte. */
export function visaOvning(s, fran, pa) {
  tyst(); const min = tur; let a = fran, i = 0, v = vers(s, a);
  const steg = () => { if (min !== tur) return; if (i >= v.ord.length) { if (a >= antal(s)) { pa.slut(); return; } a++; i = 0; v = vers(s, a); } pa.ord(a, i++); setTimeout(steg, 470); };
  setTimeout(steg, 800);
}

// ---- det användaren valt och sparat, bara på enheten ----
const NYCKEL = "dugsi-prov-2"; let minne = {};
try { minne = JSON.parse(localStorage.getItem(NYCKEL) || "{}"); } catch { /* privat läge */ }
export const inst = { v: 1, sprak: "sv", bet: "sv", uttal: true, storlek: 1, tema: "ljus", rost: "alafasy", plats: null, last: [], sparat: [], ...minne };
export function spara(o) { Object.assign(inst, o); try { localStorage.setItem(NYCKEL, JSON.stringify(inst)); } catch { /* privat läge */ } }
