#!/usr/bin/env python3
"""Klickar sig igenom skissen som ett barn. python3 design/klick.py k"""
import asyncio, pathlib, sys
from playwright.async_api import async_playwright
U=(pathlib.Path(__file__).parent/f"ut/{sys.argv[1]}.html").resolve().as_uri()
async def main():
    ok=[];fel=[]
    def t(n,v): (ok if v else fel).append(n)
    async with async_playwright() as p:
        b=await p.chromium.launch(channel="chrome")
        async def ny(w,h):
            g=await b.new_page(viewport={"width":w,"height":h}); g.on("pageerror",lambda e:fel.append(str(e))); await g.goto(U+"?tid=16:30"); g.set_default_timeout(6000); return g
        async def las(w,h):
            g=await ny(w,h); await g.click("text=Läs Koranen"); await g.click("#spela"); t(f"{w} paus syns",await g.inner_text("#spela")=="Pausa")
            sett=set()
            for _ in range(160):
                sett.add(await g.evaluate("document.querySelector('#kor .v.nu')?.dataset.v")); await g.wait_for_timeout(120)
                if len(sett)==4 and await g.inner_text("#spela")=="Lyssna": break
            t(f"{w} alla fyra verser lyste",sett=={"1","2","3","4"}); t(f"{w} knappen åter Lyssna",await g.inner_text("#spela")=="Lyssna")
            await g.click(".m >> nth=2"); await g.wait_for_timeout(300); t(f"{w} märket spelar vers 3",await g.evaluate("document.querySelector('#kor .v.nu').dataset.v")=="3" and await g.inner_text("#spela")=="Pausa")
            await g.click("#spela"); await g.click(".o >> nth=0"); t(f"{w} ord visar betydelse",(await g.inner_text("#bet")).startswith("Säg"))
            await g.click("#sjalv"); t(f"{w} en knapp under läsning",not await g.is_visible("#sjalv")); await g.wait_for_function("document.querySelectorAll('#kor .last').length===15",timeout=15000); await g.wait_for_timeout(900)
            t(f"{w} slut",(await g.inner_text("#bet")).startswith("Klart")); await g.click("#sjalv"); t(f"{w} klar återställer",await g.inner_text("#spela")=="Lyssna"); await g.close()
        async def resten(w,h):
            g=await ny(w,h); await g.click("nav >> text=Dua"); n=0
            while await g.is_visible("#dua") and n<12: await g.click("#dlast"); n+=1; await g.wait_for_timeout(60)
            t(f"{w} dua till slutet och hem ({n} tryck)",await g.is_visible("#hem") and n==6)
            await g.click("nav >> text=Koranen"); await g.fill("#q","ikhlas"); t(f"{w} sök",await g.locator("#lista button").count()==1); await g.click("#lista button"); await g.wait_for_timeout(300); t(f"{w} sura öppnas",await g.is_visible("#kor"))
            await g.go_back(); await g.wait_for_timeout(300); t(f"{w} bakåt",await g.is_visible("#lista"))
            for i in range(12): await g.click(f"nav a:not(.marke) >> nth={i%4}",no_wait_after=True)
            await g.wait_for_timeout(500); t(f"{w} snabba tryck",await g.is_visible("#bon") and await g.locator(".vy.pa").count()==1)
            await g.click("nav >> text=Hem"); await g.wait_for_timeout(300); [await g.keyboard.press("Tab") for _ in range(1)]; await g.keyboard.press("Enter"); await g.wait_for_timeout(300); t(f"{w} tangentbord",await g.is_visible("#kor")); await g.close()
        await asyncio.gather(*[f(*v) for v in((390,844),(1440,900)) for f in(las,resten)]); await b.close()
    print(len(ok),"ok;",len(fel),"fel",fel)
asyncio.run(main())
