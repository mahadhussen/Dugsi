#!/usr/bin/env python3
"""Going to a verse, and staying at one: what the unit tests cannot see.

    npm run build, serve out/ and then
    python3 scripts/browser/places.py http://localhost:3142 [part ...]

Needs Playwright for Python and Chrome. Parts: recite listen place turn wide small mic
sweep range,
and "again", which reads 5:109 aloud into the microphone from the file in DUGSI_WAV:
    ffmpeg -i https://everyayah.com/data/Husary_128kbps/005109.mp3 -af "adelay=1500,apad=pad_dur=2" -ac 1 -ar 48000 5-109.wav
"""
import asyncio
import json
import os
import sys

from playwright.async_api import async_playwright

BASE = sys.argv[1].rstrip("/")
PARTS = sys.argv[2:] or ["recite", "listen", "place", "turn", "wide", "small", "mic", "sweep", "range"]
WAV = os.environ.get("DUGSI_WAV")
SHOTS = os.environ.get("DUGSI_SHOTS")  # a folder, to look at the results too
bad = []

WHERE = """(sv) => {
  const e = document.querySelector(`.mushaf [data-sv="${sv}"]`);
  const r = (e?.firstElementChild ?? e)?.getBoundingClientRect();
  const card = [...document.querySelectorAll('.listen-card')].map((c) => c.getBoundingClientRect().top)[0];
  const nav = [...document.querySelectorAll('nav')].map((n) => n.getBoundingClientRect()).filter((n) => n.width > innerWidth * 0.9 && n.top > innerHeight / 2).map((n) => n.top)[0];
  return { top: r ? Math.round(r.top) : null, bottom: r ? Math.round(Math.min(r.bottom, r.top + 50)) : null, // its first line
    floor: Math.round(Math.min(card ?? innerHeight, nav ?? innerHeight)),
    head: Math.round(document.querySelector('header').getBoundingClientRect().bottom),
    text: document.querySelector('header').innerText,
    marked: [...document.querySelectorAll('style')].some((s) => s.textContent.includes(`"${sv}"`) && s.textContent.includes('gold-soft')),
    place: JSON.parse(localStorage.getItem('dugsi:place:v1')) };
}"""


# Scroll `n` steps of `px` and read the top bar at each: is its verse on the
# upper part of the screen, and does it ever step the other way?
SWEEP = """async ([n, px]) => {
  const out = { away: [], back: [], stops: 0 };
  let last = null;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const read = () => {
    const [, sub] = document.querySelector('header').innerText.split('\\n');
    const surah = JSON.parse(localStorage.getItem('dugsi:reading:v1')).surah;
    const v = Number(sub.match(/^\\d+:(\\d+)/)?.[1] ?? sub.match(/Verse (\\d+)/)[1]);
    const on = [...document.querySelectorAll(`.mushaf [data-sv="${surah}:${v}"]`)].flatMap((e) => (e.children.length ? [...e.children] : [e]))
      .concat([...document.querySelectorAll(`.verse-row[data-verse="${v}"]`)]) // with its translation
      .some((e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.bottom > 64 && r.top < innerHeight * 0.6; });
    return [v, on];
  };
  await wait(1200);
  dispatchEvent(new Event('wheel')); // a hand on the page: it is no longer held at the verse
  await wait(200);
  for (let i = 0; i < n; i++) {
    const y = scrollY;
    scrollBy(0, px);
    await wait(60);
    if (scrollY === y) break;
    out.stops++;
    let [v, on] = read();
    if (!on) { // the list may be measuring a page it just drew
      await wait(200);
      [v, on] = read();
    }
    if (!on && v > 1) out.away.push([v, Math.round(scrollY), [...document.querySelectorAll("[data-verse]")].map((e) => [e.dataset.verse, e.dataset.begins ?? "-", Math.round(e.getBoundingClientRect().top)]).filter((e) => e[2] > -150 && e[2] < innerHeight).join(" ")]);
    if (last !== null && (px > 0 ? v < last : v > last)) out.back.push([last, v]);
    last = v;
  }
  return out;
}"""


def expect(ok, what, got=""):
    if not ok:
        bad.append(what)
    print("  ok " if ok else "FAIL ", what, "" if ok else got, flush=True)


async def main():
    async with async_playwright() as p:
        fake = ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"]
        if WAV:
            fake.append(f"--use-file-for-fake-audio-capture={WAV}")
        browser = await p.chromium.launch(channel="chrome", args=fake)

        async def page(w, h, **settings):
            c = await browser.new_context(viewport={"width": w, "height": h}, service_workers="block")
            await c.add_init_script("localStorage.getItem('dugsi:settings:v1')||localStorage.setItem('dugsi:settings:v1',%s)" % json.dumps(json.dumps(settings)))
            g = await c.new_page()
            g.on("pageerror", lambda e: expect(False, "page error", str(e)[:200]))
            return g

        async def still(g):
            y = None
            for _ in range(40):
                await g.wait_for_timeout(250)
                now = await g.evaluate("scrollY")
                if now == y:
                    return
                y = now

        async def open_(g, path):
            await g.goto(BASE + path)
            await g.wait_for_selector(".mushaf .mline, .mushaf .verse-row")
            await still(g)

        async def find(g, sv):
            await g.locator("header button[aria-label*='search the Quran']").click()
            field = g.get_by_role("textbox", name="Search the Quran")
            await field.fill(sv)
            await field.press("Enter")
            await g.get_by_role("dialog").wait_for(state="detached")
            await g.wait_for_timeout(500)
            await still(g)

        def seen(r):
            return r["top"] is not None and r["top"] >= max(0, r["head"] - 2) and r["bottom"] <= r["floor"] + 2

        def named(r, sv):
            return f"{sv} · p." in r["text"] or f"Verse {sv.split(':')[1]}" in r["text"].split("\n")[1].split(" · ")

        async def lands(g, sv, who):
            await find(g, sv)
            r = await g.evaluate(WHERE, sv)
            first = sv.endswith(":1")
            expect(seen(r) and named(r, sv) and (r["marked"] or first) and (first or f"{r['place']['surah']}:{r['place']['verse']}" == sv), f"{who}: {sv}", r)

        async def hops(who, w, h, mode, row, start=2, **st):
            g = await page(w, h, **st)
            await open_(g, f"/quran/?surah={start}&mode={mode}")
            for sv in row:
                await lands(g, sv, who)
            await g.close()

        A = ["2:255", "2:20", "67:5", "18:10", "36:30", "67:5", "9:129"]
        if "recite" in PARTS:
            await asyncio.gather(
                hops("recite 390", 390, 844, "recite", A),
                hops("recite 1440", 1440, 900, "recite", A),
                hops("recite 390 sv", 390, 844, "recite", A[:5] + ["4:176"], showTranslation=True, translationLang="sv"),
                hops("recite 1440 sv", 1440, 900, "recite", A[:5] + ["4:176"], showTranslation=True, translationLang="sv"),
            )
        if "listen" in PARTS:
            await asyncio.gather(
                hops("listen 390", 390, 844, "listen", A),
                hops("listen 1440 sv", 1440, 900, "listen", A, showTranslation=True, translationLang="sv"),
                hops("listen 390 so", 390, 844, "listen", A[:5], showTranslation=True, translationLang="so"),
            )
        if "wide" in PARTS:
            B = ["67:12", "36:12", "44:17", "55:13", "4:176", "2:255", "9:129", "112:4"]
            await asyncio.gather(*[hops(f"listen {w}", w, h, "listen", B, start=1) for w, h in ((1200, 800), (1440, 900), (1920, 1080), (844, 390))])

        async def places(w, h):
            who = f"place {w}"
            g = await page(w, h)
            await open_(g, "/quran/?surah=2&mode=listen")
            await find(g, "2:255")
            await g.mouse.move(w / 2, h / 2)
            for _ in range(9):
                await g.mouse.wheel(0, 700)
                await g.wait_for_timeout(120)
            await still(g)
            kept = (await g.evaluate(WHERE, "2:255"))["place"]
            expect(kept["verse"] > 256, f"{who}: scrolling moves the place", kept)
            sv = f"2:{kept['verse']}"

            async def same(what):
                r = await g.evaluate(WHERE, sv)
                expect(r["place"] == kept and named(r, sv) and r["top"] is not None and r["top"] < r["floor"], f"{who}: {what} ({sv})", r)

            # A slow phone too: what is taken away must not save the top as the place.
            cdp = await g.context.new_cdp_session(g)
            await cdp.send("Emulation.setCPUThrottlingRate", {"rate": 8})
            for mode, button in (("Recite", "Recite from here"), ("Listen", "Switch to listening"), ("Recite", "Recite from here"), ("Listen", "Switch to listening")):
                await g.get_by_role("button", name=button, exact=True).click()
                await g.wait_for_timeout(900)
                await still(g)
                await same(f"to {mode}")
            await cdp.send("Emulation.setCPUThrottlingRate", {"rate": 1})
            await g.locator("a[href$='/']:visible").first.click()
            await g.get_by_text("Continue where you stopped").wait_for()
            expect(f"verse {kept['verse']}," in await g.inner_text("main"), f"{who}: Home says {sv}")
            await g.locator("a[href$='/quran/']:visible, a[href$='/quran']:visible").first.click()
            await g.wait_for_selector(".mushaf .mline")
            await still(g)
            await same("Home and back")
            await g.goto(BASE + "/quran/")
            await g.wait_for_selector(".mushaf .mline")
            await still(g)
            await same("after a reload")
            # Opening a surah is not reading it.
            await g.goto(BASE + "/")
            await g.get_by_role("button", name="Listen", exact=True).click()
            await g.wait_for_selector(".mushaf .mline")
            await still(g)
            r = await g.evaluate(WHERE, "2:1")
            expect(named(r, "2:1") and r["place"] == kept, f"{who}: Listen starts over, the place stays", r)
            await find(g, "3")
            r = await g.evaluate(WHERE, "3:1")
            expect(named(r, "3:1") and r["place"] == kept, f"{who}: another surah, the place stays", r)
            # A saved place, a reload, and then a search in Recite.
            await g.goto(BASE + "/quran/?surah=2&verse=70&mode=recite")
            await g.wait_for_selector(".mushaf .mline")
            await still(g)
            await g.goto(BASE + "/quran/")
            await g.wait_for_selector(".mushaf .mline")
            await still(g)
            await lands(g, "2:255", f"{who}, resumed")
            await g.close()

        if "place" in PARTS:
            await asyncio.gather(places(390, 844), places(1440, 900))

        async def turn(mode, a, b, **st):
            who = f"turn {mode} {a[0]}{' sv' if st else ''}"
            g = await page(*a, **st)
            await open_(g, f"/quran/?surah=2&mode={mode}")
            await find(g, "2:100")
            await g.mouse.move(400, 500)
            for _ in range(6):
                await g.mouse.wheel(0, 700)
                await g.wait_for_timeout(120)
            await still(g)
            kept = (await g.evaluate(WHERE, "2:100"))["place"]
            sv = f"2:{kept['verse']}"
            for size in (b, a, b):
                await g.set_viewport_size({"width": size[0], "height": size[1]})
                await g.wait_for_timeout(1200)
                await still(g)
                r = await g.evaluate(WHERE, sv)
                expect(r["place"] == kept and named(r, sv) and seen(r), f"{who}: at {size[0]} ({sv})", r)
            await g.close()

        if "turn" in PARTS:
            await asyncio.gather(turn("listen", (1366, 1024), (1024, 1366)), turn("recite", (1366, 1024), (1024, 1366)), turn("listen", (390, 844), (844, 390)), turn("recite", (1366, 1024), (1024, 1366), showTranslation=True))

        if "small" in PARTS:
            for w in (360, 390):
                g = await page(w, 760)
                for s in (2, 56, 63, 18):
                    await open_(g, f"/quran/?surah={s}&mode=listen")
                    cut = await g.evaluate("[...document.querySelectorAll('header .truncate')].filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.innerText)")
                    expect(not cut, f"header {w}: surah {s} whole", cut)
                await g.locator('.mushaf [data-sv="18:1"] .word').first.click()
                cut = await g.evaluate("[...document.querySelectorAll('[role=dialog] nav button')].filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.innerText)")
                expect(not cut, f"verse sheet {w}: buttons whole", cut)
                await g.keyboard.press("Escape")
                out = await g.evaluate("(() => { const c = document.querySelector('.listen-card').getBoundingClientRect(); return [...document.querySelectorAll('.listen-card button')].filter((e) => e.getBoundingClientRect().right > c.right || e.getBoundingClientRect().left < c.left).length })()")
                expect(not out, f"player {w}: buttons inside", out)
                await g.close()

        # Reciting starts at the verse the top bar names, and nowhere else.
        async def header(g):
            surah, sub = (await g.inner_text("header")).split("\n")[:2]
            if " · p. " in sub:
                return sub.split(" · ")[0]
            bits = sub.split(" · ")
            return f"{bits[0].split()[1]}:{bits[2].split()[1]}"

        async def start(g):
            await g.get_by_role("button", name="Start reciting").click(timeout=60000)
            await g.wait_for_selector(".mushaf .word-active", timeout=20000)
            return await g.evaluate("document.querySelector('.mushaf .word-active').closest('[data-sv]').dataset.sv")

        async def begins(g, what, want=None):
            before = await header(g)
            got = await start(g)
            expect(got == before and (want is None or got == want), f"{what}: starts at {before}", (got, want))
            await still(g)
            r = await g.evaluate(WHERE, got)
            expect(seen(r) and named(r, got), f"{what}: and shows it", r)
            await g.reload()
            await g.wait_for_selector(".mushaf .mline, .mushaf .verse-row")
            await still(g)

        async def wheel(g, w, h, px):
            await g.mouse.move(w / 2, h / 2)
            await g.mouse.wheel(0, px)
            await g.wait_for_timeout(300)
            await still(g)

        async def mic(w, h):
            who = f"mic {w}"
            g = await page(w, h)
            await open_(g, "/quran/?surah=5&mode=recite")
            await find(g, "5:109")
            await begins(g, f"{who}: a search", "5:109")
            await find(g, "5:109")
            await wheel(g, w, h, 40)
            await begins(g, f"{who}: a search and a nudge", "5:109")
            await find(g, "5:109")
            await wheel(g, w, h, 120)
            await begins(g, f"{who}: a search and 120 px")
            for _ in range(3):  # and it does not creep backwards
                was = await header(g)
                await begins(g, f"{who}: taken up again", was)
            for to in ("67", "78", "112"):
                await find(g, "2:25")
                await find(g, to)
                await begins(g, f"{who}: from 2:25 to surah {to}", f"{to}:1")
            await g.goto(BASE + "/quran/?surah=2&from=200&to=205&mode=recite")
            await g.wait_for_selector(".mushaf .mline")
            await still(g)
            expect(await start(g) == "2:200", f"{who}: a passage from its start")
            await g.goto(BASE + "/quran/?surah=2&verse=141&mode=recite")
            await g.wait_for_selector(".mushaf .mline")
            await still(g)
            await g.goto(BASE + "/quran/")
            await g.get_by_text("Start from the beginning").click()
            await still(g)
            await g.reload()
            await g.wait_for_selector(".mushaf .mline")
            await still(g)
            expect(await header(g) == "2:1" and not await g.get_by_text("Continuing from").count(), f"{who}: from the beginning, also after a reload", await header(g))
            await g.close()

        if "mic" in PARTS:
            await asyncio.gather(mic(390, 844), mic(1440, 900))

        # The verse in the top bar is on the screen, whichever way the page moves.
        async def sweep(w, h, surah, verse, mode, **settings):
            who = f"sweep {mode} {w}{' ' + settings['translationLang'] if settings else ''} {surah}:{verse}"
            g = await page(w, h, **settings)
            await open_(g, f"/quran/?surah={surah}&mode={mode}")
            await find(g, f"{surah}:{verse}")
            for way, px in (("up", -130), ("down", 130)):
                r = await g.evaluate(SWEEP, [55, px])
                expect(r["stops"] > 20 and not r["away"], f"{who}: {way}, in sight at {r['stops']} stops", r)
                expect(not r["back"], f"{who}: {way}, never the other way", r["back"])
                await still(g)
                if way == "up" and mode == "recite":
                    await begins(g, f"{who}: after going up")
            await g.close()

        if "sweep" in PARTS:
            sv = dict(showTranslation=True, translationLang="sv")
            for group in (
                [sweep(390, 844, 26, 209, "recite"), sweep(1440, 900, 26, 209, "recite"), sweep(844, 390, 26, 209, "listen")],
                [sweep(390, 844, 18, 100, "listen"), sweep(1440, 900, 2, 286, "recite"), sweep(844, 390, 2, 286, "recite")],
                [sweep(390, 844, 2, 200, "recite", **sv), sweep(1440, 900, 2, 200, "listen", **sv), sweep(390, 844, 2, 283, "recite")],
            ):
                await asyncio.gather(*group)

        # A passage to practise, and the way out of it.
        async def passage(w, h):
            who = f"range {w}"
            g = await page(w, h)
            await open_(g, "/quran/?surah=2&from=200&to=200&mode=recite")
            await g.get_by_role("button", name="Switch to listening").click()
            await still(g)
            r = await g.evaluate(WHERE, "2:200")
            expect(named(r, "2:200") and seen(r), f"{who}: listening opens at the passage", r)
            for _ in range(3):
                await g.mouse.move(w / 2, h / 2)
                await g.mouse.wheel(0, 900)
                await g.wait_for_timeout(150)
            await still(g)
            at = await header(g)
            expect(int(at.split(":")[1]) > 200, f"{who}: read on", at)
            await g.get_by_role("button", name="Recite from here").click()
            await still(g)
            expect(await g.get_by_text("Practising verses").count() == 0, f"{who}: the passage is let go")
            await begins(g, f"{who}: recite from here", at)
            await g.goto(BASE + "/quran/?surah=2&from=200&to=205&mode=recite")
            await g.wait_for_selector(".mushaf .mline")
            await still(g)
            await g.get_by_role("button", name="Switch to listening").click()
            await still(g)
            await g.get_by_role("button", name="Recite from here").click()
            await still(g)
            expect(await g.get_by_text("Practising verses").count() == 1, f"{who}: still in the passage, it stays")
            at = await header(g)
            got = await start(g)
            expect(got == at == "2:200", f"{who}: and starts at its start", (at, got))
            await g.close()

        if "range" in PARTS:
            await asyncio.gather(passage(390, 844), passage(1440, 900))

        async def again(w, h):
            who = f"again {w}"
            g = await page(w, h)
            await open_(g, "/quran/?surah=5&verse=109&mode=recite")
            await g.wait_for_function("!/Model \\d+%/.test(document.body.innerText)", timeout=90000)
            for how in ("Try again", "Start reciting", None):
                expect(await start(g) == "5:109", f"{who}: starts at 5:109")
                await g.wait_for_timeout(14000)
                await g.get_by_role("button", name="Stop reciting").click()
                await g.get_by_role("button", name="Try again").wait_for(timeout=60000)
                await still(g)
                r = await g.evaluate(WHERE, "5:109")
                expect(await header(g) == "5:109" and r["place"]["verse"] in (109, 110), f"{who}: the result leaves the place alone", (await header(g), r["place"]))
                box = await g.evaluate("(() => { const r = document.querySelector('[data-results]').getBoundingClientRect(); return [r.top, r.bottom, innerHeight]; })()")
                expect(50 <= box[0] < 140 and box[1] > 150, f"{who}: the result is on screen", box)
                if SHOTS:
                    await g.screenshot(path=f"{SHOTS}/again-{w}.png")
                await g.mouse.move(w / 2, h / 2)
                await g.mouse.wheel(0, 500)
                await still(g)
                expect(await header(g) == "5:109", f"{who}: so does looking down the page", await header(g))
                if how == "Try again":
                    await g.get_by_role("button", name=how).click()
                    await g.wait_for_timeout(400)
                    await still(g)
                    r = await g.evaluate(WHERE, "5:109")
                    expect(seen(r) and named(r, "5:109"), f"{who}: Try again shows 5:109", r)
            # The results are still there, but the reader has gone on.
            await find(g, "5:20")
            await wheel(g, w, h, 600)
            r = await g.evaluate(SWEEP, [6, 130])
            expect(not r["away"], f"{who}: to another verse with the results open", r)
            await begins(g, f"{who}: from there")
            await g.close()

        if "again" in PARTS:
            size = os.environ.get("DUGSI_WIDTH")  # one width at a time: the models are heavy
            for w, h in ((390, 844), (1440, 900)):
                if size in (None, str(w)):
                    await again(w, h)
        await browser.close()


asyncio.run(main())
print("FAILED:" if bad else "all good", *bad, sep="\n  " if bad else "")
sys.exit(bool(bad))
