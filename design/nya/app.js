import * as K from "./karna.js";
import { STUND, AMNE, KAP } from "./ord.js";
const { inst, spara } = K, rot = document.documentElement;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const T = (sv, en) => (inst.sprak === "en" ? en : sv);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const ik = (n) => `<svg class="i" aria-hidden="true"><use href="#s-${n}"/></svg>`;
const arab = (n) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]);
const lugnt = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const kort = (n) => (n.h ? `${n.h} ${T("tim", "h")} ` : "") + (n.m || !n.h ? `${n.m} min` : "");
const bnamn = (k) => { const n = K.BONNAMN[k]; return Array.isArray(n) ? T(...n) : n; };
const stnamn = (id) => T(STUND[id], K.MOMENTS.find((m) => m.id === id).title);
const knamn = (n) => T(KAP[n - 1], K.CHAPTERS[n - 1].title);
const plats = () => inst.plats || { s: 1, a: 1 };
const app = $("#app"), las = { s: 0, a: 1, lage: "vila" };
let vy = "", tillbaka = null, skrollTill = 0;

/* ---------- ramen ---------- */
const NAV = () => [["hem", "hem", T("Hem", "Home")], ["koranen", "bok", T("Koranen", "Quran")], ["dua", "dua", "Dua"], ["bon", "tid", T("Bön", "Prayer")]];
function ram() {
  rot.dataset.v = inst.v; rot.lang = inst.sprak; rot.dataset.storlek = inst.storlek;
  rot.dataset.tema = inst.tema === "auto" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "mork" : "ljus") : inst.tema;
  $("#nav").innerHTML = `<a class="marke" href="#hem">Dugsi</a>` + NAV().map(([h, i, n]) => `<a class="tryck" href="#${h}">${ik(i)}<span>${n}</span></a>`).join("");
  $$("#vaxel button").forEach((b) => b.setAttribute("aria-pressed", +b.dataset.v === inst.v));
  markeraNav();
}
const markeraNav = () => $$("#nav a:not(.marke)").forEach((a) => { const h = a.hash.slice(1), p = h === vy || (h === "koranen" && vy === "las") || (h === "dua" && vy === "duor") || (h === "hem" && vy === "inst"); p ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"); });
const kugge = () => `<a class="ikn tryck" href="#inst" aria-label="${T("Inställningar", "Settings")}">${ik("kugge")}</a>`;
const topp = (rubrik, hoger = "", vanster = "") => `<header class="topp">${vanster}<h1>${rubrik}</h1>${hoger}</header>`;
let toastT; function saj(t) { const e = $("#toast"); e.textContent = t; e.classList.add("pa"); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove("pa"), 4200); }

/* ---------- himlen ---------- */
function ritaHimmel(stig) {
  const el = $(".himmel"); if (!el) return; const h = K.himmel(), w = el.clientWidth, H = el.clientHeight, bred = innerWidth >= 900, liten = innerHeight < 500;
  h.farger.forEach((c, i) => el.style.setProperty("--h" + (i + 1), `rgb(${c})`));
  const kant = bred ? 70 : 34, t = $(".htext", el), under = t.offsetTop + t.offsetHeight + 34, x0 = bred ? w * 0.36 : kant, x1 = w - kant, bas = H - (bred ? 30 : 20), top = Math.max(bas - (x1 - x0) * 0.4, bred ? H * 0.2 : Math.min(under, bas - (liten ? 24 : 40)));
  const p = (x) => [x0 + (x1 - x0) * x, bas - (bas - top) * Math.sin(Math.PI * x)];
  $("path", el).setAttribute("d", Array.from({ length: 61 }, (_, i) => (i ? "L" : "M") + p(i / 60).map((v) => v.toFixed(1)).join(" ")).join(""));
  const s = $(".sol", el), satt = (x) => (s.style.transform = `translate(${p(x).map((v) => v.toFixed(1) + "px").join(",")})`);
  s.classList.toggle("mane", !h.sol);
  if (stig && !lugnt()) { const n = 24; s.animate(Array.from({ length: n + 1 }, (_, i) => ({ transform: `translate(${p((h.x * i) / n).map((v) => v + "px").join(",")})` })), { duration: 1400, easing: "cubic-bezier(.23,1,.32,1)" }); }
  satt(h.x);
}
const himmel = (inre) => `<div class="himmel"><svg class="bage" aria-hidden="true"><path fill="none" stroke="#fff" stroke-opacity=".34" stroke-width="1.3"/></svg><span class="sol" aria-hidden="true"></span>${inre}</div>`;
const datum = (d = K.nu()) => { const t = new Intl.DateTimeFormat(T("sv-SE", "en-GB"), { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Stockholm" }).format(d); return t[0].toUpperCase() + t.slice(1); };

/* ---------- hem ---------- */
const HEM = {
  1(n, p, st) { return himmel(`<div class="htext"><div class="hrad"><p>${datum()}</p>${kugge()}</div><p class="np">${T("Nästa bön", "Next prayer")}</p><b>${bnamn(n.key)} ${n.tid}</b><p>${T("Om", "In")} ${kort(n)}</p></div>`) + `<div class="gor">${rad("bok", inst.plats ? T("Fortsätt läsa", "Keep reading") : T("Läs Koranen", "Read the Quran"), `${K.namn(p.s)}, ${T("vers", "verse")} ${p.a}`, `#las-${p.s}-${p.a}`, 1)}${rad("dua", stnamn(st), T("Passar just nu", "Right for now"), `#dua-${st}`)}</div>`; },
  2(n, p, st) { const horn = '<svg class="horn" viewBox="0 0 60 60" aria-hidden="true"><path d="M2 58V2h56M2 30h12l8-8V2M14 30l16-16M2 14h12V2"/></svg>'; return `<div class="parm" id="parm"><div class="gram">${horn.repeat(4)}<div class="medalj"><svg viewBox="0 0 200 200" aria-hidden="true"><rect x="34" y="34" width="132" height="132"/><rect x="34" y="34" width="132" height="132" transform="rotate(45 100 100)"/><circle cx="100" cy="100" r="62"/></svg><p lang="ar" dir="rtl"${K.SURAHS[p.s - 1].nameArabic.length > 6 ? ` class="lang"` : ""}>${K.SURAHS[p.s - 1].nameArabic}</p></div><h1>${K.namn(p.s)}</h1><p class="psub">${T("Vers", "Verse")} ${p.a} ${T("av", "of")} ${K.antal(p.s)}, ${T("sida", "page")} ${K.pageOf(p.s, p.a)}</p><a class="knapp guld tryck" id="oppna" href="#las-${p.s}-${p.a}">${inst.plats ? T("Fortsätt läsa", "Keep reading") : T("Börja läsa", "Start reading")}</a></div></div><div class="idag"><div class="irad"><h2>${datum()}</h2>${kugge()}</div><a class="tryck" href="#bon"><span>${T("Nästa bön", "Next prayer")}<small>${T("Om", "In")} ${kort(n)}</small></span><b>${bnamn(n.key)} ${n.tid}</b></a><a class="tryck" href="#dua-${st}"><span>${T("Dua just nu", "Dua for now")}<small>${T("En i taget", "One at a time")}</small></span><b>${stnamn(st)}</b></a><a class="tryck" href="#koranen"><span>${T("Alla suror", "All surahs")}<small>${T("Sök och hitta", "Search and find")}</small></span><b>${T("Innehåll", "Contents")}</b></a></div>`; },
  3(n, p, st) { const d = K.dagen(); return `<div class="fhem"><div class="hrad"><p>${datum()}</p>${kugge()}</div><div class="stort"><h1>${bnamn(n.key)}<br><em>${T("om", "in")} ${kort(n)}</em></h1><div class="linje" role="img" aria-label="${T("Dagens böner", "Today's prayers")}, ${bnamn(n.key)} ${n.tid}"><i style="transform:scaleX(${d.nu})"></i>${d.punkter.map((x) => `<span style="left:${x.x * 100}%" class="${x.x <= d.nu ? "f" : ""}${x.key === n.key ? " n" : ""}"></span>`).join("")}</div><p class="fsub">${n.imorgon ? T("I morgon", "Tomorrow") + " " : ""}${n.tid}</p></div><div class="gor">${rad("bok", inst.plats ? T("Fortsätt läsa", "Keep reading") : T("Läs Koranen", "Read the Quran"), `${K.namn(p.s)}, ${T("vers", "verse")} ${p.a}`, `#las-${p.s}-${p.a}`, 1)}${rad("dua", stnamn(st), T("Passar just nu", "Right for now"), `#dua-${st}`)}</div></div>`; },
};
const rad = (i, a, b, h, stor) => `<a class="rad${stor ? " stor" : ""} tryck" href="${h}">${ik(i)}<span><strong>${a}</strong><small>${b}</small></span>${ik("hoger")}</a>`;
function hem(forsta) {
  app.innerHTML = `<section class="vy hem">${HEM[inst.v](K.nasta(), plats(), K.stunder()[0])}</section>`; ritaHimmel(forsta);
  const o = $("#oppna"); if (o) o.onclick = (e) => { if (lugnt() || e.metaKey) return; e.preventDefault(); const h = o.hash; $("#parm").classList.add("oppnas"); setTimeout(() => (vy === "hem" ? (location.hash = h) : 0), 420); };
}

/* ---------- Koranens lista och sök ---------- */
let filter = "alla", fraga = "";
function koranen() {
  const f = [["alla", T("Alla", "All")], ["last", T("Lästa", "Read")], ["sparat", T("Sparade", "Saved")]];
  app.innerHTML = `<section class="vy lista-vy">${topp(inst.v === 2 ? T("Innehåll", "Contents") : T("Koranen", "Quran"))}<div class="sokrad"><label class="sok" for="q">${ik("sok")}<input id="q" type="search" autocomplete="off" enterkeyhint="search" aria-label="${T("Sök", "Search")}" placeholder="${T("Sök sura eller ord", "Search surah or word")}"></label><div class="seg" role="group" aria-label="${T("Visa", "Show")}">${f.map(([k, n]) => `<button class="tryck" data-f="${k}" aria-pressed="${k === filter}">${n}</button>`).join("")}</div></div><p class="sr" id="traff" aria-live="polite"></p><div id="lista"></div></section>`;
  $("#q").value = fraga; $("#q").oninput = (e) => { fraga = e.target.value; lista(); };
  $$("[data-f]").forEach((b) => (b.onclick = () => { filter = b.dataset.f; fraga = $("#q").value = ""; $$("[data-f]").forEach((x) => x.setAttribute("aria-pressed", x === b)); lista(); })); lista();
}
const suraRad = (s) => `<li><a class="tryck" href="#las-${s.id}-1"><span class="nr">${s.id}</span><span class="n"><strong>${s.name}</strong><small>${s.ayahCount} ${T("verser", "verses")}${inst.last.includes(s.id) ? `, ${T("läst", "read")}` : ""}</small></span><i class="prick" aria-hidden="true"></i><span class="a" lang="ar" dir="rtl">${s.nameArabic}</span><span class="sidn" aria-hidden="true">${K.pageOf(s.id, 1)}</span></a></li>`;
const versRad = (s, a, t) => `<li><a class="tryck" href="#las-${s}-${a}"><span class="n"><strong>${K.namn(s)}, ${T("vers", "verse")} ${a}</strong>${t ? `<small class="utdrag">${t}</small>` : ""}</span>${ik("hoger")}</a></li>`;
function lista() {
  const l = $("#lista"), r = K.sok(fraga, inst.bet); let h = "";
  if (r) {
    h = [r.platser.length && `<ul class="lista vers">${r.platser.map((p) => versRad(p.surah, p.ayah, p.type === "page" ? `${T("Sida", "Page")} ${p.page}` : p.type === "juz" ? `Juz ${p.juz}` : p.title || "")).join("")}</ul>`, r.suror.length && `<ul class="lista">${r.suror.map(suraRad).join("")}</ul>`, r.verser.length && `<h2 class="mellan">${T("I verserna", "In the verses")}</h2><ul class="lista vers">${r.verser.map((v) => versRad(v.surah, v.ayah, `${v.p > 60 ? "… " : ""}${esc(v.t.slice(Math.max(0, v.p - 60), v.p))}<mark>${esc(v.t.slice(v.p, v.p + v.l))}</mark>${esc(v.t.slice(v.p + v.l, v.p + v.l + 80))}`)).join("")}</ul>`].filter(Boolean).join("") || `<p class="tomt">${T("Inget hittades. Prova ett annat ord eller surans nummer.", "Nothing found. Try another word or the surah's number.")}</p>`;
    $("#traff").textContent = `${r.platser.length + r.suror.length + r.verser.length} ${T("träffar", "results")}`;
  } else if (filter === "sparat") h = inst.sparat.length ? `<ul class="lista vers">${inst.sparat.map((k) => { const [s, a] = k.split(":").map(Number); return versRad(s, a, esc(K.vers(s, a).bet(inst.bet === "ingen" ? "sv" : inst.bet).slice(0, 90))); }).join("")}</ul>` : `<p class="tomt">${T("Tryck på en vers och välj Spara, så hamnar den här.", "Tap a verse and choose Save, and it will be here.")}</p>`;
  else { const s = filter === "last" ? K.SURAHS.filter((x) => inst.last.includes(x.id)) : K.SURAHS; h = s.length ? `<ul class="lista">${s.map(suraRad).join("")}</ul>` : `<p class="tomt">${T("När du har läst en hel sura hamnar den här.", "When you have read a whole surah it will be here.")}</p>`; }
  l.innerHTML = h;
}

/* ---------- läsa ---------- */
const ordet = (o, i) => `<span class="o" data-i="${i}">${o}</span>`;
const text = (s, a) => { const o = K.vers(s, a).ord, n = o.length - 1; return `${o.slice(0, n).map(ordet).join(" ")}${n ? " " : ""}<span class="ihop">${ordet(o[n], n)}\u00a0${marke(s, a)}</span>`; };
const marke = (s, a) => `<button class="m" data-m="${s}:${a}" aria-label="${T("Lyssna på vers", "Listen to verse")} ${a}">${arab(a)}</button>`;
const bism = () => `<p class="koran bism" lang="ar" dir="rtl">${K.vers(1, 1).ord.join(" ")}</p>`;
const bilaga = (s) => (s === 1 || s === 9 ? "" : bism());
const slutet = (s) => (s < 114 ? `<a class="rad tryck nastasura" href="#las-${s + 1}-1">${ik("bok")}<span><strong>${T("Nästa sura", "Next surah")}</strong><small>${K.namn(s + 1)}</small></span>${ik("hoger")}</a>` : "");
const bet = (s, a) => { const v = K.vers(s, a); return `${inst.bet !== "ingen" ? `<p class="bet" lang="${inst.bet}">${esc(v.bet(inst.bet))}</p>` : ""}${inst.uttal ? `<p class="utt">${esc(v.uttal)}</p>` : ""}`; };

const LASARE = {
  1: { // ett lugnt flöde
    html(s) { let h = "", sida = 0; const ut = []; for (let a = 1; a <= K.antal(s); a++) { const p = K.pageOf(s, a); if (p !== sida) { if (h) ut.push(h + "</p>"); h = `<p class="koran" lang="ar" dir="rtl">`; sida = p; } h += `<span class="v" data-sv="${s}:${a}">${text(s, a)}</span> `; } ut.push(h + "</p>"); return `<div class="sida"><div class="flode">${bilaga(s)}${ut.join("")}</div>${slutet(s)}</div><aside class="under" id="under" aria-live="polite"></aside>`; },
    visa() { $("#under").innerHTML = `<p class="vnr">${T("Vers", "Verse")} ${las.a}</p>` + bet(las.s, las.a); rulla(); },
  },
  2: { // den tryckta sidan
    html() { return `<aside class="under" id="under"></aside><div class="uppslag" id="uppslag"></div>`; },
    visa(riktning) {
      const p = K.pageOf(las.s, las.a), tva = uppslag(), forsta = tva && p % 2 === 0 ? p - 1 : p, u = $("#uppslag"), nyckel = `${forsta}-${tva}-${inst.storlek}`;
      if (u.dataset.k !== nyckel) {
        u.dataset.k = nyckel; u.innerHTML = [forsta, tva && forsta + 1].filter(Boolean).map(blad).join(""); passa();
        if (riktning && !lugnt()) $$(".blad", u).forEach((b) => b.animate([{ transform: `translateX(${-riktning * 9}%)`, opacity: 0.2 }, { transform: "none", opacity: 1 }], { duration: 340, easing: "cubic-bezier(.23,1,.32,1)" }));
        const vs = []; for (const b of $$(".blad", u)) for (const e of $$("[data-m]", b)) vs.push(e.dataset.m.split(":").map(Number));
        $("#under").innerHTML = inst.bet === "ingen" ? "" : `<h2>${T("Betydelse", "Meaning")}</h2>` + vs.map(([s, a], i) => `${i && vs[i - 1][0] !== s ? `<h3>${K.namn(s)}</h3>` : ""}<div class="ub" data-ub="${s}:${a}"><p class="vnr">${a}</p><p class="bet">${esc(K.vers(s, a).bet(inst.bet))}</p></div>`).join("");
      }
      const n = $(`[data-ub="${las.s}:${las.a}"]`); $$(".ub.nu").forEach((x) => x.classList.remove("nu")); if (n) { n.classList.add("nu"); const r = $("#under"); r.scrollTo({ top: n.offsetTop - 60, behavior: lugnt() ? "auto" : "smooth" }); }
      const o = $(`[data-sv="${las.s}:${las.a}"] .o`, u); if (!o) return; if (dator()) { if (u.scrollHeight > u.clientHeight + 4) { const y = u.scrollTop + o.getBoundingClientRect().top - u.getBoundingClientRect().top; u.scrollTo({ top: y < u.clientHeight * 0.7 ? 0 : y - 90, behavior: riktning || lugnt() ? "auto" : "smooth" }); } } else if (inst.storlek === 2) rulla();
    },
  },
  3: { // en vers i taget
    html(s) { return `<div class="rader">${bilaga(s)}${Array.from({ length: K.antal(s) }, (_, i) => `<article class="v" data-sv="${s}:${i + 1}"><p class="koran" lang="ar" dir="rtl">${text(s, i + 1)}</p><div class="vb">${bet(s, i + 1)}</div></article>`).join("")}${slutet(s)}</div>`; },
    visa() { rulla(); },
  },
};
/** Två sidor bredvid varandra bara när de blir läsbara, annars en stor. */
const uppslag = () => innerWidth >= 900 && innerHeight >= 880;
const dator = () => innerWidth >= 900 && innerHeight >= 500;
/** En sida ur den tryckta Koranen, rad för rad som i appen. */
function blad(p) {
  const rader = K.koran().sidor[p - 1], stor = inst.storlek === 2;
  return `<div class="blad${p <= 2 ? " ram" : ""}${stor ? " flyt" : ""}" data-sida="${p}"><div class="tr">${rader.map((r) => r[0] === "h" ? `<div class="l lh"><span>${ik("ros")}</span><b lang="ar" dir="rtl">${K.SURAHS[r[1] - 1].nameArabic}</b><span>${ik("ros")}</span></div>` : r[0] === "b" ? `<div class="l lb" lang="ar" dir="rtl">${K.vers(1, 1).ord.join(" ")}</div>` : `<div class="l lt${p <= 2 || r.some(([s, a, , , m]) => m && a === K.antal(s)) ? " lc" : ""}" lang="ar" dir="rtl">${r.map(([s, a, f, t, m]) => { const o = K.vers(s, a).ord; let h = ""; for (let i = f; i < t; i++) h += ordet(o[i], i) + " "; return `<span class="v" data-sv="${s}:${a}">${h}${m ? marke(s, a) + " " : ""}</span>`; }).join("")}</div>`).join(" ")}</div><p class="sidnr">${p}</p></div>`;
}
/** Bredaste raden bestämmer storleken, så att varje rad ryms som i tryck. */
function passa() {
  if (inst.storlek === 2) return; const T0 = $$(".blad .tr"), st = T0.map((t) => { t.classList.add("mat");
    t.style.fontSize = "40px"; let w = 0; for (const l of $$(".lt", t)) { let n = 0; const d = $$(".o,.m", l); for (const c of d) n += c.getBoundingClientRect().width; w = Math.max(w, n + (d.length - 1) * 40 * 0.16); }
    return Math.min(((40 * t.clientWidth) / w) * 0.985, !uppslag() ? 99 : (40 * t.clientHeight) / $$(".l", t).reduce((h, l) => h + l.offsetHeight, 0) * 0.985);
  });
  T0.forEach((t) => { t.classList.remove("mat"); t.style.fontSize = Math.min(...st).toFixed(2) + "px"; });
  if (uppslag()) { const k = Math.min(...T0.map((t) => t.clientHeight / t.scrollHeight)); if (k < 0.999) T0.forEach((t) => (t.style.fontSize = (parseFloat(t.style.fontSize) * k * 0.985).toFixed(2) + "px")); }
}
function rulla() {
  const mal = $(`[data-sv="${las.s}:${las.a}"]`); if (!mal) return; skrollTill = Date.now() + 900;
  const ga = (b) => { const r = mal.getBoundingClientRect(), ovan = $(".las .topp").getBoundingClientRect().bottom + 6, under = innerHeight - ($(".styr")?.offsetHeight || 90) - 110; const y = inst.v === 3 ? r.top - Math.max(ovan, (innerHeight - Math.min(r.height, innerHeight * 0.6)) * 0.4) : r.top < ovan || r.top > under - 60 || (r.bottom > under && r.height < under - ovan) ? r.top - ovan - (dator() ? 24 : 50) : 0; if (Math.abs(y) > 3) scrollTo({ top: scrollY + y, behavior: b }); };
  if (las.ny) { las.ny = 0; let n = 0; const min = gang; const om = () => { if (min !== gang || rord > start) return; ga("auto"); if (++n < 20) requestAnimationFrame(om); }, start = Date.now(); om(); } else ga(lugnt() ? "auto" : "smooth");
}
function lasa(s, a) {
  Object.assign(las, { s, a, lage: "vila", ny: 1 }); const L = LASARE[inst.v];
  app.innerHTML = `<section class="vy las">${topp(K.namn(s), `<button class="ikn tryck" id="aa" aria-label="${T("Textens utseende", "Text settings")}">${ik("aa")}</button>`, `<a class="ikn tryck" href="#koranen" aria-label="${T("Alla suror", "All surahs")}">${ik("vanster")}</a>`)}${L.html(s)}<div class="styr" id="styr"></div></section>`;
  $("#aa").onclick = textark; styr(); L.visa(); markera(); spara({ plats: { s, a } });
}
function markera() { $$(".v.nu").forEach((v) => v.classList.remove("nu")); if (las.lage !== "ova") $$(`[data-sv="${las.s}:${las.a}"]`).forEach((v) => v.classList.add("nu")); }
function till(s, a, riktning) {
  const byt = s !== las.s; las.s = s; las.a = a; spara({ plats: { s, a } });
  if (byt && inst.v !== 2) { const l = las.lage; lasa(s, a); las.lage = l; styr(); } else { LASARE[inst.v].visa(riktning); markera(); if (byt) $("h1").textContent = K.namn(s); }
}
function styr() {
  const l = las.lage, e = $("#styr"); if (!e) return; $(".las").dataset.lage = l;
  const sid = inst.v === 1 || l === "ova" || l === "klar" ? null : inst.v === 2 ? [T("Nästa sida", "Next page"), T("Förra sidan", "Previous page")] : [T("Förra versen", "Previous verse"), T("Nästa vers", "Next verse")];
  const k = l === "ova" ? `<button class="knapp fylld tryck" data-g="vila">${T("Avsluta", "Stop")}</button>` : l === "klar" ? `<button class="knapp tryck" data-g="igen">${T("Läs igen", "Read again")}</button>${las.s < 114 ? `<a class="knapp fylld tryck" href="#las-${las.s + 1}-1">${T("Nästa sura", "Next surah")}</a>` : `<button class="knapp fylld tryck" data-g="vila">${T("Klar", "Done")}</button>`}` : `<button class="knapp fylld tryck" data-g="${l === "spelar" ? "paus" : "spela"}">${l === "spelar" ? ik("paus") + T("Pausa", "Pause") : ik("spela") + T("Lyssna", "Listen")}</button>${l === "spelar" ? "" : `<button class="knapp tryck" data-g="ova" id="ova">${ik("mik")}${T("Läs själv", "Read aloud")}</button>`}`;
  e.innerHTML = `${l === "ova" ? `<p class="styrtext">${T("Läs högt. Så här ser det ut när du läser.", "Read aloud. This is how it looks as you read.")}</p>` : l === "klar" ? `<p class="styrtext klar">${T("Klart. Du har läst hela", "Done. You have read all of")} ${K.namn(las.s)}.</p>` : ""}${sid ? `<button class="knapp sid tryck" data-g="v" aria-label="${sid[0]}">${ik("vanster")}</button>` : ""}<div class="mitt">${k}</div>${sid ? `<button class="knapp sid tryck" data-g="h" aria-label="${sid[1]}">${ik("hoger")}</button>` : ""}`;
}
const slackt = () => $$(".o.last").forEach((o) => o.classList.remove("last"));
function lage(l) { las.lage = l; markera(); styr(); }
function vila() { K.tyst(); slackt(); lage("vila"); }
const ljudfinns = () => saj(T("I provversionen finns ljud för Al-Fatihah, de tre sista surorna och Ayat al-Kursi.", "This preview has sound for Al-Fatihah, the last three surahs and Ayat al-Kursi."));
function lyssna(s, a, ggr = 1) {
  if (!K.harLjud(s, a)) { ljudfinns(); return; } slackt(); const l = []; if (ggr > 1) for (let i = 0; i < ggr; i++) l.push([s, a]); else for (let i = a; i <= K.antal(s) && K.harLjud(s, i); i++) l.push([s, i]);
  las.lage = "spelar"; styr(); K.spela(l, { vers: (x, y) => till(x, y), slut: () => { if (ggr === 1 && las.a === K.antal(s) && a === 1) last(s); lage("vila"); }, fel: () => { lage("vila"); saj(T("Ljudet gick inte att spela.", "The sound could not be played.")); } });
}
const last = (s) => { if (!inst.last.includes(s)) spara({ last: [...inst.last, s] }); };
function ova(s, a) {
  K.tyst(); tystSaj(); slackt(); las.a = a; lage("ova");
  K.visaOvning(s, a, { ord: (v, i) => { if (v !== las.a) { till(s, v); } $$(`[data-sv="${s}:${v}"] [data-i="${i}"]`).forEach((o) => o.classList.add("last")); }, slut: () => { if (a === 1) last(s); lage("klar"); } });
}
function sidbyt(r) { // +1 framåt i Koranen
  const p = K.pageOf(las.s, las.a), steg = uppslag() ? 2 : 1, ny = Math.max(1, Math.min(604, (steg === 2 && p % 2 === 0 ? p - 1 : p) + r * steg)); if (ny === p) return; if (las.lage === "spelar") { K.tyst(); las.lage = "vila"; styr(); }
  const f = K.koran().sidor[ny - 1].find((x) => Array.isArray(x[0])); const start = f.find((x) => x[2] === 0) || f[0]; till(start[0], start[1], r);
}
function stega(r) { let { s, a } = las; a += r; if (a < 1 || a > K.antal(s)) return; if (las.lage === "spelar") { lyssna(s, a); return; } till(s, a); }
app.addEventListener("click", (e) => {
  const g = e.target.closest("[data-g]"); if (g) { const k = g.dataset.g; ({ spela: () => lyssna(las.s, las.a), paus: vila, vila, ova: () => ova(las.s, las.a), igen: () => ova(las.s, 1), v: () => (inst.v === 2 ? sidbyt(1) : stega(-1)), h: () => (inst.v === 2 ? sidbyt(-1) : stega(1)) })[k](); return; }
  if (vy !== "las" || las.lage === "ova") return; const m = e.target.closest("[data-m]"), v = e.target.closest("[data-sv]");
  if (m) { const [s, a] = m.dataset.m.split(":").map(Number); if (las.lage === "spelar" && las.s === s && las.a === a) vila(); else lyssna(s, a); return; }
  if (v && (e.target.closest(".o") || inst.v === 3)) { const [s, a] = v.dataset.sv.split(":").map(Number); if (las.lage === "spelar") vila(); if (las.lage === "klar") vila(); till(s, a); versark(s, a); }
});
let rord = 0; for (const h of ["touchstart", "wheel", "keydown", "mousedown"]) addEventListener(h, () => (rord = Date.now()), { passive: true });
/* svep mellan sidorna */
let sx = null; app.addEventListener("touchstart", (e) => { sx = inst.v === 2 && vy === "las" && e.touches.length === 1 && e.target.closest("#uppslag") ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
app.addEventListener("touchend", (e) => { if (!sx || las.lage === "ova") return; const dx = e.changedTouches[0].clientX - sx[0], dy = e.changedTouches[0].clientY - sx[1]; sx = null; if (Math.abs(dx) > 50 && Math.abs(dx) > 2 * Math.abs(dy)) sidbyt(dx > 0 ? 1 : -1); }, { passive: true });
addEventListener("keydown", (e) => { if (vy !== "las" || $("dialog[open]") || /INPUT/.test(e.target.tagName) || las.lage === "ova") return; if (e.key === "ArrowLeft") inst.v === 2 ? sidbyt(1) : stega(1); else if (e.key === "ArrowRight") inst.v === 2 ? sidbyt(-1) : stega(-1); });
/* platsen följer när man själv bläddrar i texten */
let st; addEventListener("scroll", () => { if (vy !== "las" || inst.v === 2 || las.lage !== "vila" || Date.now() < skrollTill) return; clearTimeout(st); st = setTimeout(() => { if (vy !== "las" || las.lage !== "vila" || $("dialog[open]") || Date.now() < skrollTill) return; let b = null, mal = innerHeight * 0.38; for (const v of $$(".v")) { const r = v.getBoundingClientRect(); if (r.bottom < 90) continue; if (r.top > innerHeight) break; const d = r.top > mal ? r.top - mal : r.bottom < mal ? mal - r.bottom : 0; if (!b || d < b[0]) b = [d, v]; } if (!b) return; const [s, a] = b[1].dataset.sv.split(":").map(Number); if (a === las.a) return; las.a = a; spara({ plats: { s, a } }); markera(); if (inst.v === 1) $("#under").innerHTML = `<p class="vnr">${T("Vers", "Verse")} ${a}</p>` + bet(s, a); }, 180); }, { passive: true });

/* ---------- ark ---------- */
const dlg = $("#ark");
function ark(html, bind) { dlg.innerHTML = `<div class="arkin">${html}</div>`; if (!dlg.open) dlg.showModal(); bind && bind(dlg); }
const stang = () => dlg.open && dlg.close();
dlg.addEventListener("click", (e) => { if (e.target === dlg || e.target.closest("[data-stang]")) stang(); });
const arktopp = (t) => `<div class="arktopp"><h2>${t}</h2><button class="ikn tryck" data-stang aria-label="${T("Stäng", "Close")}">${ik("kryss")}</button></div>`;
function versark(s, a) {
  const k = `${s}:${a}`, v = K.vers(s, a), sp = () => inst.sparat.includes(k);
  ark(`${arktopp(`${K.namn(s)}, ${T("vers", "verse")} ${a}`)}<div class="arkvers"><p class="bet" lang="${inst.bet}">${esc(v.bet(inst.bet === "ingen" ? "sv" : inst.bet))}</p><p class="utt">${esc(v.uttal)}</p></div><div class="val"><button class="tryck" data-a="l">${ik("spela")}${T("Lyssna härifrån", "Listen from here")}</button><button class="tryck" data-a="u">${ik("igen")}${T("Hör tre gånger", "Hear three times")}</button><button class="tryck" data-a="o">${ik("mik")}${T("Läs själv härifrån", "Read aloud from here")}</button><button class="tryck" data-a="s" aria-pressed="${sp()}">${ik("spara")}<span>${sp() ? T("Sparad", "Saved") : T("Spara", "Save")}</span></button></div>`, (d) => {
    $$("[data-a]", d).forEach((b) => (b.onclick = () => { const x = b.dataset.a; if (x === "s") { spara({ sparat: sp() ? inst.sparat.filter((y) => y !== k) : [...inst.sparat, k] }); b.setAttribute("aria-pressed", sp()); $("span", b).textContent = sp() ? T("Sparad", "Saved") : T("Spara", "Save"); return; } stang(); x === "o" ? ova(s, a) : lyssna(s, a, x === "u" ? 3 : 1); }));
  });
}
const segm = (k, val) => `<div class="seg" role="group">${val.map(([v, n]) => `<button class="tryck" data-i="${k}" data-val="${v}" aria-pressed="${String(k === "storlek" && inst.v === 2 ? Math.max(1, inst.storlek) : inst[k]) === String(v)}">${n}</button>`).join("")}</div>`;
const VAL = { storlek: () => inst.v === 2 ? [[1, T("Som i boken", "As in the book")], [2, T("Större", "Larger")]] : [[0, T("Liten", "Small")], [1, T("Mellan", "Medium")], [2, T("Stor", "Large")]], bet: () => [["sv", "Svenska"], ["en", "English"], ["so", "Soomaali"], ["ingen", T("Ingen", "None")]], uttal: () => [[true, T("Visa", "Show")], [false, T("Dölj", "Hide")]], tema: () => [["auto", T("Automatiskt", "Automatic")], ["ljus", T("Ljust", "Light")], ["mork", T("Mörkt", "Dark")]], sprak: () => [["sv", "Svenska"], ["en", "English"]] };
const NAMN = () => ({ storlek: T("Textstorlek", "Text size"), bet: T("Betydelse", "Meaning"), uttal: T("Uttal med våra bokstäver", "Pronunciation"), tema: T("Utseende", "Appearance"), sprak: T("Appens språk", "App language") });
const falt = (k) => `<div class="falt"><h3>${NAMN()[k]}</h3>${segm(k, VAL[k]())}</div>`;
const bindVal = (r, efter) => $$("[data-i][data-val]", r).forEach((b) => (b.onclick = () => { const k = b.dataset.i, v = b.dataset.val; spara({ [k]: v === "true" ? true : v === "false" ? false : k === "storlek" ? +v : v }); ram(); efter(); }));
function textark() { const rita = () => ark(arktopp(T("Text", "Text")) + falt("storlek") + falt("bet") + (inst.v === 2 ? "" : falt("uttal")), (d) => bindVal(d, () => { const l = las.a; if (las.lage !== "vila") K.tyst(); lasa(las.s, l); rita(); })); rita(); }
function rostark() { ark(arktopp(T("Röst", "Voice")) + `<p class="utt">${T("Valet sparas. I provversionen hörs alltid Mishary Rashid Alafasy.", "Your choice is saved. This preview always plays Mishary Rashid Alafasy.")}</p><div class="val roster">${K.RECITERS.map((r) => `<button class="tryck" data-r="${r.id}" aria-pressed="${r.id === inst.rost}"><span><strong>${r.name}</strong><small lang="ar">${r.arabicName}</small></span>${r.id === inst.rost ? ik("bock") : ""}</button>`).join("")}</div>`, (d) => $$("[data-r]", d).forEach((b) => (b.onclick = () => { spara({ rost: b.dataset.r }); stang(); if (vy === "inst") installningar(); }))); }

/* ---------- inställningar ---------- */
function installningar() {
  const r = K.RECITERS.find((x) => x.id === inst.rost) || K.RECITERS[0];
  app.innerHTML = `<section class="vy inst">${topp(T("Inställningar", "Settings"), "", `<a class="ikn tryck" href="#hem" aria-label="${T("Hem", "Home")}">${ik("vanster")}</a>`)}<div class="instn">${["sprak", "bet", "storlek", "tema", "uttal"].map(falt).join("")}<div class="falt"><h3>${T("Röst", "Voice")}</h3><button class="rad tryck" id="rost">${ik("spela")}<span><strong>${r.name}</strong><small>${T("Byt röst", "Change voice")}</small></span>${ik("hoger")}</button></div></div></section>`;
  bindVal(app, installningar); $("#rost").onclick = rostark;
}

/* ---------- dua ---------- */
let dl = null; const klara = {};
function duaLista(k) {
  if (/^k\d+$/.test(k)) { const n = +k.slice(1); return { k, namn: knamn(n), ids: K.DUAS.filter((d) => d.ch === n).map((d) => d.id), reps: {} }; }
  const m = K.MOMENTS.find((x) => x.id === k) || K.MOMENTS.find((x) => x.id === K.stunder()[0]); return { k: m.id, namn: stnamn(m.id), ids: m.ids, reps: m.reps || {}, kvall: !!m.evening };
}
function dua(k) { const l = duaLista(k); if (!dl || dl.k !== l.k) dl = { ...l, i: 0 }; else Object.assign(dl, l); ritaDua(); }
function ritaDua(r) {
  K.tyst(); const d = K.getDua(dl.ids[dl.i]), x = K.textOf(d, dl.kvall), rep = dl.reps[d.id] || d.rep || 1, nk = `${dl.k}:${d.id}`, a = klara[nk] || 0, sist = dl.i === dl.ids.length - 1, vag = d.kind === "guide", lj = (d.quran || []).flatMap(([s, f, t]) => Array.from({ length: t - f + 1 }, (_, i) => [s, f + i])), harL = lj.length && lj.every(([s, v]) => K.harLjud(s, v));
  app.innerHTML = `<section class="vy las dua">${topp(dl.namn, `<a class="till tryck" href="#duor">${T("Alla duor", "All duas")}</a>`)}<div class="sida"><p class="dtext" lang="ar" dir="rtl">${esc(x.ar)}</p></div><aside class="under"><p class="vnr">${dl.i + 1} ${T("av", "of")} ${dl.ids.length}</p>${inst.uttal && x.tr && !vag ? `<p class="utt">${esc(x.tr)}</p>` : ""}<details${vag ? " open" : ""}><summary class="tryck">${T("Betydelse på engelska", "Meaning")}</summary><p class="bet liten" lang="en">${esc(x.en)}</p></details>${vag ? "" : `<p class="rak" aria-live="polite">${rep <= 10 ? Array.from({ length: rep }, (_, i) => `<i class="${i < a ? "p" : ""}"></i>`).join("") : `<b>${a}</b>`}<span>${rep === 1 ? T("Läs en gång", "Say it once") : `${T("Läs", "Say it")} ${rep} ${T("gånger", "times")}`}</span></p>`}${harL ? `<button class="knapp tryck" id="dlj">${ik("spela")}${T("Lyssna", "Listen")}</button>` : ""}</aside><div class="styr"><button class="knapp sid tryck" id="df" aria-label="${T("Förra duan", "Previous dua")}"${dl.i ? "" : " disabled"}>${ik("vanster")}</button><div class="mitt"><button class="knapp fylld tryck" id="dk">${vag || a >= rep ? (sist ? T("Klar", "Done") : T("Nästa dua", "Next dua")) : T("Jag har läst", "I have said it")}</button></div><button class="knapp sid tryck" id="dn" aria-label="${T("Nästa dua", "Next dua")}"${sist ? " disabled" : ""}>${ik("hoger")}</button></div></section>`;
  if (r && !lugnt()) $(".sida").animate([{ transform: `translateX(${r * 24}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 260, easing: "cubic-bezier(.23,1,.32,1)" }); else if (r === 0) $(".vy").style.animation = "none";
  const hoppa = (n) => { dl.i += n; ritaDua(n); scrollTo(0, 0); };
  $("#df").onclick = () => hoppa(-1); $("#dn").onclick = () => hoppa(1);
  $("#dk").onclick = () => { if (!vag && a < rep) { klara[nk] = a + 1; ritaDua(0); $("#dk").focus({ preventScroll: true }); } else if (!sist) hoppa(1); else { dl.i = 0; location.hash = "hem"; } };
  const b = $("#dlj"); if (b) { let pa = 0; const satt = (p) => { pa = p; b.innerHTML = p ? ik("paus") + T("Pausa", "Pause") : ik("spela") + T("Lyssna", "Listen"); }; b.onclick = () => { if (pa) { K.tyst(); satt(0); } else { satt(1); K.spela(lj, { vers() {}, slut: () => satt(0), fel: () => { satt(0); saj(T("Ljudet gick inte att spela.", "The sound could not be played.")); } }); } }; }
}
function duor() {
  const nu = K.stunder();
  app.innerHTML = `<section class="vy duor">${topp(T("Alla duor", "All duas"), "", `<a class="ikn tryck" href="#dua" aria-label="Dua">${ik("vanster")}</a>`)}<div class="dspalt"><div><h2 class="mellan">${T("Dagens stunder", "Moments of the day")}</h2><ul class="lista vers">${K.MOMENTS.map((m) => `<li><a class="tryck" href="#dua-${m.id}"><span class="n"><strong>${stnamn(m.id)}</strong><small>${m.ids.length} ${T("duor", "duas")}${nu[0] === m.id ? `, ${T("passar just nu", "right for now")}` : ""}</small></span>${ik("hoger")}</a></li>`).join("")}</ul></div><div><h2 class="mellan">${T("Ämnen", "Topics")}</h2>${K.TOPICS.map((t) => `<details class="amne"><summary class="tryck">${T(AMNE[t.id], t.title)}${ik("ned")}</summary><ul class="lista vers">${K.CHAPTERS.filter((c) => c.topic === t.id).map((c) => `<li><a class="tryck" href="#dua-k${c.n}"><span class="n"><strong>${knamn(c.n)}</strong></span>${ik("hoger")}</a></li>`).join("")}</ul></details>`).join("")}</div></div></section>`;
}

/* ---------- bön ---------- */
let dag = 0;
function bon(forsta) {
  const d = new Date(K.nu().getTime() + dag * 864e5), n = K.nasta(), t = K.tider(d), m = K.nu();
  const li = t.map((b) => { const nar = !dag && b.key === n.key && !n.imorgon, f = !dag && b.nar <= m; return `<li class="${nar ? "nu" : f ? "forbi" : ""}${b.bon ? "" : " sol-li"}"${nar ? ' aria-current="time"' : ""}><span>${bnamn(b.key)}</span>${nar ? `<small>${T("Nästa", "Next")}</small>` : ""}<b>${b.tid}</b></li>`; }).join("");
  const rub = T("Bönetider", "Prayer times"), om = `${bnamn(n.key)} ${T("om", "in")} ${kort(n)}`;
  app.innerHTML = `<section class="vy bon">${inst.v === 1 ? himmel(`<div class="htext"><h1>${rub}</h1><p>${om}</p></div>`) : topp(rub, `<p class="omt">${om}</p>`)}<div class="btabell"><div class="dagval"><button class="ikn tryck" id="d-" aria-label="${T("Dagen före", "Day before")}">${ik("vanster")}</button><p aria-live="polite">${dag ? datum(d) : `${T("Idag", "Today")}, ${datum(d).toLowerCase()}`}</p><button class="ikn tryck" id="d+" aria-label="${T("Dagen efter", "Day after")}">${ik("hoger")}</button></div><ol class="tider">${li}</ol></div></section>`;
  if (forsta === 0) $(".vy").style.animation = "none"; ritaHimmel(forsta);
  document.getElementById("d-").onclick = () => { dag--; bon(0); document.getElementById("d-").focus(); }; document.getElementById("d+").onclick = () => { dag++; bon(0); document.getElementById("d+").focus(); };
}

/* ---------- vägarna ---------- */
let gang = 0;
const tystSaj = () => $("#toast").classList.remove("pa");
async function visa(ny = 1) {
  const min = ++gang, [h, ...r] = (location.hash.slice(1) || "hem").split("-"), mal = ["hem", "koranen", "las", "dua", "duor", "bon", "inst"].includes(h) ? h : "hem";
  K.tyst(); las.lage = "vila"; stang(); tystSaj(); if (mal !== "bon") dag = 0; vy = mal; markeraNav();
  if (["koranen", "las", "dua"].includes(mal) && !K.koran()) { app.innerHTML = `<section class="vy vanta"><p>${T("Öppnar Koranen", "Opening the Quran")}</p></section>`; await K.redo; if (min !== gang) return; }
  app.className = "v-" + mal;
  if (mal === "hem") hem(ny); else if (mal === "koranen") koranen(); else if (mal === "dua") dua(r.join("-")); else if (mal === "duor") duor(); else if (mal === "bon") bon(ny); else if (mal === "inst") installningar();
  else { const s = Math.max(1, Math.min(114, +r[0] || plats().s)), a = Math.max(1, Math.min(K.antal(s), +r[1] || 1)); lasa(s, a); }
  if (mal !== "las") scrollTo(0, 0);
}
addEventListener("hashchange", () => visa());
addEventListener("resize", () => { ritaHimmel(); if (vy === "las" && inst.v === 2) { delete $("#uppslag").dataset.k; LASARE[2].visa(); markera(); } });
document.fonts.ready.then(() => { if (vy === "las" && inst.v === 2) passa(); });
setInterval(() => { if (document.hidden || dlg.open) return; if (vy === "hem") hem(0); else if (vy === "bon") bon(0); if (vy === "hem") $(".vy").style.animation = "none"; }, 30000);
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", ram);
$("#vaxel").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; spara({ v: +b.dataset.v }); ram(); if (vy === "las") history.replaceState(null, "", `#las-${las.s}-${las.a}`); visa(); });
window.Prov = { K, sattTid: (t) => { K.sattTid(t); visa(0); }, v: (n) => { spara({ v: n }); ram(); visa(); }, las, inst };
ram(); visa();
