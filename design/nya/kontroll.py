#!/usr/bin/env python3
"""Mäter och fotar alla tre versionerna. python3 design/nya/kontroll.py [bredder]"""
import asyncio, os, pathlib, re, sys
from playwright.async_api import async_playwright
H = pathlib.Path(__file__).resolve().parent.parent; URL = (H / "ut/nya.html").as_uri(); D = H / "ut/bilder/nya"; D.mkdir(parents=True, exist_ok=True)
M = re.search(r'M = """(.*?)"""', (H / "kontroll.py").read_text(), re.S).group(1).replace("\\\\", "\\")
S = ["hem", "koranen", "las-1-3", "las-2-255", "las-112-1", "dua", "duor", "bon", "inst"]; ST = {390: 844, 360: 640, 844: 390, 768: 1024, 1366: 768, 1920: 1080, 2560: 1300}
async def stang(b):
    """Chrome hänger ibland när det stängs."""
    try: await asyncio.wait_for(b.close(), 5)
    except Exception: pass
    __import__("sys").stdout.flush(); os._exit(0)
async def main():
    fel = []
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome")
        async def en(w, v):
            c = await b.new_context(viewport={"width": w, "height": ST[w]}, has_touch=w < 900); g = await c.new_page()
            g.on("pageerror", lambda e: fel.append(f"{v}/{w}: {e}")); g.on("console", lambda m: m.type == "error" and fel.append(f"{v}/{w}: {m.text[:160]}"))
            await g.goto(URL + "?tid=12:40"); await g.evaluate("v=>Prov.v(v)", v)
            for s in S:
                await g.evaluate("s=>{location.hash=s}", s); await g.wait_for_timeout(1500 if s == "hem" else 900); m = await g.evaluate(M); await g.screenshot(path=D / f"{v}-{w}-{s}.png")
                sm = [x for x in m['sma'] if not (v == 2 and x.startswith('Lyssna på vers'))]; an = [f"små {sm}"] * bool(sm) + [f"text {m['minstText']} {m['minsta']}"] * (m["minstText"] < 16) + ["namnlös"] * bool(m["namnlosa"]) + ["SIDLED"] * m["sidled"] + [f"bredd {m['bredd']}"] * (m["bredd"] < .9 and w >= 1366)
                if an: print(v, w, s, " | ".join(an))
            await c.close()
        for w in [int(x) for x in sys.argv[1:]] or list(ST): await asyncio.gather(*(en(w, v) for v in (1, 2, 3)))
        print("skriptfel", fel or "inga", flush=True); await stang(b)
asyncio.run(main())
