// Gemensam grund för alla riktningar. Ren logik, inget utseende.
// Klockan, bönetiderna, solen, ljudet och sparandet är samma överallt.
(function () {
  const D = JSON.parse(document.getElementById("dugsi-data").textContent);
  const LJUD = JSON.parse(document.getElementById("dugsi-ljud").textContent); // "112:1" -> data:audio/mpeg
  const BON = [["fajr", "Fajr"], ["sunrise", "Soluppgång"], ["dhuhr", "Dhuhr"], ["asr", "Asr"], ["maghrib", "Maghrib"], ["isha", "Isha"]];
  const tillMin = (s) => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };
  const tillText = (m) => { m = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); };
  const klamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

  let last = null; // minuter efter midnatt när provspaken håller tiden, annars null
  const lyssnare = new Set();
  const goteborg = () => {
    const d = Object.fromEntries(new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date()).map((p) => [p.type, p.value]));
    return { dag: `${d.year}-${d.month}-${d.day}`, min: +d.hour * 60 + +d.minute };
  };
  const minut = () => (last === null ? goteborg().min : last);
  const dagar = Object.keys(D.tider);
  const tider = () => D.tider[goteborg().dag] || D.tider[dagar[0]];
  const bonetider = () => { const t = tider(); return BON.map(([key, namn]) => ({ key, namn, tid: t[key], min: tillMin(t[key]), bon: key !== "sunrise" })); };

  /** Nästa bön: { key, namn, tid, om (minuter), text: "1 tim 5 min", imorgon } */
  function nasta(min = minut()) {
    const b = bonetider().filter((x) => x.bon);
    const n = b.find((x) => x.min > min);
    const v = n || b[0];
    const om = n ? v.min - min : v.min + 1440 - min;
    const h = Math.floor(om / 60), m = om % 60;
    return { ...v, om, imorgon: !n, text: [h && `${h} tim`, m && `${m} min`].filter(Boolean).join(" ") || "nu" };
  }

  /** Dygnets fas, räknad ur dagens riktiga tider. */
  function fas(min = minut()) {
    const t = Object.fromEntries(bonetider().map((x) => [x.key, x.min]));
    if (min < t.fajr) return "natt";
    if (min < t.sunrise) return "gryning";
    if (min < t.dhuhr) return "morgon";
    if (min < t.asr) return "dag";
    if (min < t.maghrib) return "eftermiddag";
    if (min < t.isha) return "skymning";
    return "natt";
  }

  /** Solen (eller månen): x 0..1 från uppgång till nedgång, hojd 0..1 över horisonten, uppe = är det solen. */
  function himlakropp(min = minut()) {
    const t = Object.fromEntries(bonetider().map((x) => [x.key, x.min]));
    if (min >= t.sunrise && min <= t.maghrib) {
      const x = (min - t.sunrise) / (t.maghrib - t.sunrise);
      return { sol: true, x, hojd: Math.sin(Math.PI * x) };
    }
    const langd = 1440 - t.maghrib + t.sunrise;
    const x = (min > t.maghrib ? min - t.maghrib : min + 1440 - t.maghrib) / langd;
    return { sol: false, x, hojd: Math.sin(Math.PI * x) };
  }

  /** Blandar en palett över dygnet. nycklar: { natt, gryning, uppgang, dag, kvall, nedgang, skymning } med listor av [r,g,b]. */
  function palett(nycklar, min = minut()) {
    const t = Object.fromEntries(bonetider().map((x) => [x.key, x.min]));
    const P = [[0, "natt"], [t.fajr - 20, "natt"], [t.fajr + (t.sunrise - t.fajr) * 0.55, "gryning"], [t.sunrise + 5, "uppgang"], [t.sunrise + (t.dhuhr - t.sunrise) * 0.5, "dag"], [t.dhuhr + (t.asr - t.dhuhr) * 0.5, "dag"], [t.asr + (t.maghrib - t.asr) * 0.4, "kvall"], [t.maghrib - 5, "nedgang"], [t.maghrib + (t.isha - t.maghrib) * 0.5, "skymning"], [t.isha, "natt"], [1440, "natt"]];
    let i = 0; while (i < P.length - 2 && min >= P[i + 1][0]) i++;
    const a = nycklar[P[i][1]], b = nycklar[P[i + 1][1]], u = klamp((min - P[i][0]) / Math.max(1, P[i + 1][0] - P[i][0]));
    return a.map((c, j) => c.map((v, k) => Math.round(v + (b[j][k] - v) * u)));
  }

  /** Stundens duor: morgon före Dhuhr, kväll från Asr, annars efter bönen, "innan du sover" på natten. */
  function duastund(min = minut()) {
    const f = fas(min);
    if (f === "gryning" || f === "morgon") return { id: "morning", namn: "Morgonens duor", duor: [75, 76, 77, 80] };
    if (f === "dag") return { id: "after-dhuhr", namn: "Efter Dhuhr", duor: [75, 76] };
    if (f === "eftermiddag" || f === "skymning") return { id: "evening", namn: "Kvällens duor", duor: [75, 76] };
    return { id: "sleep", namn: "Innan du sover", duor: [99, 100, 105] };
  }

  // ---- ljud: ett element, återanvänt (iPhone låter bara ett upplåst element spela) ----
  let el = null, pagar = 0;
  function stoppa() { pagar++; if (el) { el.pause(); el.onended = el.ontimeupdate = el.onerror = null; } }
  /** Spelar verser i följd. pa: { vers(n), framsteg(n, 0..1), slut(), fel() }. Ger en stoppfunktion. */
  function spela(sura, fran, till, pa = {}) {
    stoppa(); const mitt = pagar; el = el || new Audio();
    const kor = (n) => {
      if (mitt !== pagar) return;
      if (n > till) { pa.slut && pa.slut(); return; }
      const src = LJUD[`${sura}:${n}`];
      if (!src) { pa.fel && pa.fel("Ljudet finns bara för Al-Ikhlas i skissen."); return; }
      el.src = src; pa.vers && pa.vers(n);
      el.ontimeupdate = () => { if (mitt === pagar && el.duration) pa.framsteg && pa.framsteg(n, el.currentTime / el.duration); };
      el.onended = () => { if (mitt === pagar) kor(n + 1); };
      el.onerror = () => { if (mitt === pagar) pa.fel && pa.fel("Ljudet gick inte att spela."); };
      el.play().catch(() => { if (mitt === pagar) pa.fel && pa.fel("Ljudet gick inte att spela."); });
    };
    kor(fran); return stoppa;
  }

  /** Visning av övningen: appen lyssnar INTE i skissen, orden tänds i läsfart. pa: { ord(n, i), slut() }. */
  function visaOvning(sura, pa = {}, ms = 620) {
    stoppa(); const mitt = pagar; const ord = D.text[sura].verser.flatMap((v) => v.ord.map((_, i) => [v.n, i])); let k = 0;
    const steg = () => { if (mitt !== pagar) return; if (k >= ord.length) { pa.slut && pa.slut(); return; } pa.ord && pa.ord(...ord[k++]); setTimeout(steg, ms); };
    setTimeout(steg, 700); return stoppa;
  }

  const spar = {
    las: (k, s) => { try { const v = localStorage.getItem("dugsi-skiss-" + k); return v === null ? s : JSON.parse(v); } catch { return s; } },
    skriv: (k, v) => { try { localStorage.setItem("dugsi-skiss-" + k, JSON.stringify(v)); } catch { /* privat läge */ } },
  };
  const meddela = () => lyssnare.forEach((f) => f(minut()));
  setInterval(() => { if (last === null) meddela(); }, 30000);

  window.Dugsi = {
    suror: D.suror, text: D.text, duor: Object.fromEntries(D.duor.map((d) => [d.id, d])),
    minut, tillText, tillMin, klamp, bonetider, nasta, fas, himlakropp, palett, duastund, spela, stoppa, visaOvning, spar,
    lugnt: () => matchMedia("(prefers-reduced-motion: reduce)").matches,
    /** Provspaken: minuter efter midnatt, eller null för den riktiga klockan. */
    sattTid(m) { last = m; meddela(); },
    vidTid(f) { lyssnare.add(f); f(minut()); return () => lyssnare.delete(f); },
  };
  const p = new URLSearchParams(location.search).get("tid");
  if (p && /^\d\d:\d\d$/.test(p)) last = tillMin(p);
  addEventListener("message", (e) => { if (e.data && e.data.dugsiTid !== undefined) window.Dugsi.sattTid(e.data.dugsiTid); });
})();
