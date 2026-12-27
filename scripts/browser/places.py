#!/usr/bin/env python3
"""Going to a verse, and staying at one: what the unit tests cannot see.

    npm run build, serve out/ and then
    python3 scripts/browser/places.py http://localhost:3142 [part ...]

Needs Playwright for Python and Chrome. Parts: recite listen place turn wide small.
"""
import asyncio
import json
import sys

from playwright.async_api import async_playwright

BASE = sys.argv[1].rstrip("/")
PARTS = sys.argv[2:] or ["recite", "listen", "place", "turn", "wide", "small"]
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


def expect(ok, what, got=""):
    if not ok:
        bad.append(what)
    print("  ok " if ok else "FAIL ", what, "" if ok else got, flush=True)


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(channel="chrome")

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

            for mode in ("Recite", "Listen"):
                await g.get_by_role("button", name=mode, exact=True).first.click()
                await g.wait_for_timeout(900)
                await still(g)
                await same(f"to {mode}")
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
        await browser.close()


asyncio.run(main())
print("FAILED:" if bad else "all good", *bad, sep="\n  " if bad else "")
sys.exit(bool(bad))
