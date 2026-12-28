#!/usr/bin/env python3
"""Går igenom alla flöden i en version, på telefon: klick.py <version>"""
import asyncio, os, pathlib, sys
from playwright.async_api import async_playwright
H = pathlib.Path(__file__).resolve().parent.parent; URL = (H / "ut/nya.html").as_uri(); V = int(sys.argv[1]); D = H / "ut/bilder/nya"; fel = []; ok = 0
def prov(namn, bra, x=""):
    global ok
    if bra: ok += 1
    else: fel.append(f"{namn} {x}")
async def stang(b):
    """Chrome hänger ibland när det stängs."""
    try: await asyncio.wait_for(b.close(), 5)
    except Exception: pass
    __import__("sys").stdout.flush(); os._exit(0)
async def main():
  try: await kor()
  except Exception as e: print(V, "STOPP", str(e)[:400], fel, flush=True)
async def kor():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome", args=["--autoplay-policy=no-user-gesture-required", "--mute-audio"])
        c = await b.new_context(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True); g = await c.new_page(); g.set_default_timeout(5000)
        g.on("pageerror", lambda e: fel.append(f"skriptfel {e}")); g.on("console", lambda m: m.type == "error" and fel.append(m.text[:150]))
        t = lambda s="#app": g.evaluate("s=>document.querySelector(s)?.innerText??''", s)
        ga = lambda h, w=500: g.evaluate("h=>{location.hash=h}", h); ha = lambda: g.evaluate("location.hash"); nuv = lambda: g.evaluate("[Prov.las.s,Prov.las.a,Prov.las.lage]")
        await g.goto(URL + "?tid=12:40"); await g.click(f"#vaxel [data-v='{V}']"); await g.wait_for_timeout(900)
        # hem till läsning
        await g.click("#oppna" if V == 2 else ".gor .stor"); await g.wait_for_timeout(1000); prov("öppna från hem", (await ha()).startswith("#las-1-1"), await ha())
        # lyssna, vers byts, pausa
        await g.click("[data-g=spela]"); await g.wait_for_timeout(700); prov("spelar", (await nuv())[2] == "spelar"); prov("pausknapp", "Pausa" in await t("#styr"))
        await g.wait_for_function("Prov.las.a===2", timeout=9000); prov("följer versen", True); await g.click("[data-g=paus]"); prov("pausar", (await nuv())[2] == "vila")
        # märket spelar, ordet öppnar menyn
        await ga("las-112-1"); await g.wait_for_timeout(900); await g.click("[data-m='112:2']"); await g.wait_for_timeout(400); prov("märket spelar", await nuv() == [112, 2, "spelar"], await nuv()); await g.click("[data-g=paus]")
        await g.click("[data-sv='112:3'] .o >> nth=0"); await g.wait_for_timeout(400); prov("ordet öppnar menyn", "vers 3" in await t("#ark"), await t("#ark")); await g.screenshot(path=D / f"{V}-ark.png")
        await g.click("#ark [data-a=s]"); prov("sparar", "Sparad" in await t("#ark")); await g.click("#ark [data-stang]"); prov("stänger", not await g.evaluate("document.querySelector('#ark').open"))
        await g.click("[data-sv='112:3'] .o >> nth=0"); await g.click("#ark [data-a=u]"); await g.wait_for_timeout(300); prov("tre gånger", (await nuv()) == [112, 3, "spelar"]); await g.click("[data-g=paus]")
        # utan ljud: vänligt besked
        await ga("las-36-1"); await g.wait_for_timeout(700); await g.click("[data-g=spela]"); await g.wait_for_timeout(300); prov("besked om ljud", "provversionen" in await t("#toast")); prov("ligger i vila", (await nuv())[2] == "vila")
        # läsa själv till slut
        await ga("las-112-1"); await g.wait_for_timeout(700); await g.click("[data-g=ova]"); await g.wait_for_timeout(3000); prov("orden tänds", await g.evaluate("document.querySelectorAll('.o.last').length") >= 3); await g.screenshot(path=D / f"{V}-ova.png")
        await g.wait_for_function("Prov.las.lage==='klar'", timeout=12000); prov("klart", "Du har läst hela Al-Ikhlas" in await t("#styr")); await g.screenshot(path=D / f"{V}-klar.png"); await g.click("#styr a.fylld"); await g.wait_for_timeout(600); prov("nästa sura", (await nuv())[:2] == [113, 1])
        # bläddra
        if V != 1:
            await ga("las-2-3"); await g.wait_for_timeout(900); a = await nuv(); await g.click("[data-g=h]"); await g.wait_for_timeout(500); m = await nuv(); prov("höger pil", m[1] == 4 if V == 3 else m[:2] == [1, 1], m); await g.click("[data-g=v]"); await g.wait_for_timeout(500); prov("vänster pil", (await nuv())[:2] == ([2, 3] if V == 3 else [2, 1]), await nuv())
        if V == 2:
            await ga("las-114-1"); await g.wait_for_timeout(500); await g.click("[data-g=v]"); prov("sista sidan stannar", (await nuv())[:2] == [114, 1]); await ga("las-2-6"); await g.wait_for_timeout(500)
            await g.evaluate("""()=>{const e=document.querySelector('#uppslag .o'),f=(n,x)=>e.dispatchEvent(new TouchEvent(n,{bubbles:true,touches:n==='touchend'?[]:[new Touch({identifier:1,target:e,clientX:x,clientY:300})],changedTouches:[new Touch({identifier:1,target:e,clientX:x,clientY:300})]}));f('touchstart',80);f('touchend',260)}"""); await g.wait_for_timeout(500); prov("svep åt höger ger nästa sida", (await nuv())[:2] == [2, 17], await nuv())
        # omladdning minns platsen
        await ga("las-18-10"); await g.wait_for_timeout(800); await g.reload(); await g.wait_for_timeout(1200); prov("minns vid omladdning", (await nuv())[:2] == [18, 10], await nuv())
        prov("versen syns", await g.evaluate("(()=>{const r=[...document.querySelectorAll('[data-sv=\"18:10\"] .o')][0].getBoundingClientRect();return r.top>100&&r.top<innerHeight-160})()"))
        await ga("hem"); await g.wait_for_timeout(500); x = await t(); prov("fortsätt på hem", "Al-Kahf" in x and "10" in x and "Fortsätt" in x, x)
        # sök
        await ga("koranen"); await g.wait_for_timeout(500); prov("114 suror", await g.evaluate("document.querySelectorAll('.lista li').length") == 114)
        for f, v in {"yasin": "Ya-Sin", "36": "Ya-Sin", "2:255": "vers 255", "kursi": "Al-Baqarah", "tålamod": "vers", "sida 5": "Sida 5", "الملك": "Al-Mulk", "qqqxyz": "Inget hittades"}.items():
            await g.fill("#q", f); await g.wait_for_timeout(250); x = await t("#lista"); prov(f"sök {f}", v in x, x[:80])
        await g.fill("#q", ""); await g.click("[data-f=sparat]"); prov("sparat filter", "Al-Ikhlas" in await t("#lista")); await g.click("[data-f=last]"); prov("läst filter", "Al-Ikhlas" in await t("#lista"), await t("#lista")); await g.click("[data-f=alla]")
        # dua
        await ga("dua"); await g.wait_for_timeout(500); prov("dua för stunden", "Efter Dhuhr" in await t()); await g.click("#dk"); await g.wait_for_timeout(300); prov("räknar läsning", "Nästa dua" in await t("#dk")); await g.click("#dk"); await g.wait_for_timeout(400); prov("nästa dua", "2 av" in await t()); await g.click("summary"); prov("betydelse öppnas", await g.evaluate("document.querySelector('.under details').open"))
        await ga("duor"); await g.wait_for_timeout(400); prov("ämnen", await g.evaluate("document.querySelectorAll('.amne').length") == 13); prov("alla kapitel", await g.evaluate("document.querySelectorAll('.amne li').length") == 132); await g.click(".amne >> nth=5"); await g.click(".amne >> nth=5 >> li a >> nth=1"); await g.wait_for_timeout(400); prov("kapitel öppnas", (await ha()).startswith("#dua-k"), await ha())
        await ga("dua-sleep"); await g.wait_for_timeout(400); x = 0
        while not await g.evaluate("!!document.querySelector('#dlj')") and x < 14: await g.click("#dn"); x += 1; await g.wait_for_timeout(60)
        await g.click("#dlj"); await g.wait_for_timeout(300); prov("dua spelas", "Pausa" in await t("#dlj")); await g.click("#dlj")
        # bön
        await ga("bon"); await g.wait_for_timeout(500); x = await t(); prov("sex tider", await g.evaluate("document.querySelectorAll('.tider li').length") == 6); await g.click("[id='d+']"); prov("nästa dag", "29 december" in await t("#app")); await g.click("[id='d-']"); prov("tillbaka idag", "Idag" in await t())
        # inställningar
        await ga("inst"); await g.wait_for_timeout(300); await g.click("[data-i=sprak][data-val=en]"); prov("engelska", "Settings" in await t()); prov("menyn på engelska", "Prayer" in await t("#nav")); await g.click("[data-i=bet][data-val=so]"); await ga("las-112-1"); await g.wait_for_timeout(700); prov("somalisk betydelse", "Dheh" in await t() or "dheh" in await t(), (await t())[-200:]); await ga("inst"); await g.wait_for_timeout(300); await g.click("#rost"); await g.click("#ark [data-r] >> nth=2"); prov("byter röst", "Husary" in await t(), await t()); await g.click("[data-i=sprak][data-val=sv]"); await g.click("[data-i=bet][data-val=sv]"); await g.click("[data-i=tema][data-val=mork]")
        # mörkt, alla vyer + kontrast
        K = """()=>{const L=c=>{const a=c.map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*a[0]+.7152*a[1]+.0722*a[2]},P=s=>{const m=s.match(/[\\d.]+/g).map(Number);return s.startsWith('color(')?[m[0]*255,m[1]*255,m[2]*255,m[3]??1]:m};const ut=[];for(const e of document.querySelectorAll('body *')){if(![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())||!e.checkVisibility({opacityProperty:true,visibilityProperty:true})||e.closest('.himmel,.rader,script,style,:disabled,#toast'))continue;let bg=[255,255,255];for(let p=e;p;p=p.parentElement){const c=P(getComputedStyle(p).backgroundColor);if((c[3]??1)>.9){bg=c;break}}const f=P(getComputedStyle(e).color),a=L(f),b=L(bg),k=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);if(k<4.5&&!(parseFloat(getComputedStyle(e).fontSize)>=24&&k>=3))ut.push(e.textContent.trim().slice(0,20)+' '+k.toFixed(1))}return [...new Set(ut)].slice(0,6)}"""
        for tema in ("mork", "ljus"):
            await ga("inst"); await g.wait_for_timeout(250); await g.click(f"[data-i=tema][data-val={tema}]")
            for s in ("hem", "koranen", "las-112-1", "dua", "duor", "bon", "inst"):
                await ga(s); await g.wait_for_timeout(520); k = await g.evaluate(K); prov(f"kontrast {tema} {s}", not k, k)
                if tema == "mork": await g.screenshot(path=D / f"{V}-m-{s}.png")
        # stor text
        await ga("inst"); await g.wait_for_timeout(250); await g.click("[data-i=storlek][data-val='2']"); await ga("las-2-255"); await g.wait_for_timeout(900); await g.screenshot(path=D / f"{V}-stor.png"); prov("stor text ryms", await g.evaluate("document.documentElement.scrollWidth<=innerWidth+1")); 0
        await ga("hem"); await g.wait_for_timeout(300); await g.evaluate("history.back()"); await g.wait_for_timeout(600); prov("bakåt", await ha() == "#las-2-255", await ha())
        print(V, ok, "ok", len(fel), "fel", *["\n  FEL " + str(f)[:260] for f in fel], flush=True)
        await stang(b)
asyncio.run(main())
