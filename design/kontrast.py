#!/usr/bin/env python3
"""Vit text mot himlen, varje halvtimme: mäter ljusaste pixeln bakom texten. python3 design/kontrast.py k"""
import asyncio, io, pathlib, sys
from PIL import Image
from playwright.async_api import async_playwright
U=(pathlib.Path(__file__).parent/f"ut/{sys.argv[1]}.html").resolve().as_uri()
lin=lambda c:(c/255/12.92 if c/255<=.03928 else ((c/255+.055)/1.055)**2.4)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(channel="chrome")
        async def en(w,h,s):
            g=await b.new_page(viewport={"width":w,"height":h}); await g.goto(f"{U}?tid=00:00#{s}"); await g.add_style_tag(content="*{transition:none!important}.himmel :is(p,b,h1){color:transparent!important}")
            r=await g.evaluate("s=>[...document.querySelectorAll('#'+s+' .himmel :is(p,b,h1)')].filter(e=>e.textContent.trim()).map(e=>{const g=document.createRange();g.selectNodeContents(e);const r=g.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]})",s); v=(99,"")
            for m in range(0,1440,30):
                await g.evaluate("m=>Dugsi.sattTid(m)",m); im=Image.open(io.BytesIO(await g.screenshot())).convert("RGB")
                for x0,y0,x1,y1 in r:
                    k=im.crop((int(x0),int(y0),int(x1)+6,int(y1))); L=max(.2126*lin(a)+.7152*lin(q)+.0722*lin(c) for _,(a,q,c) in k.getcolors(10**6)); v=min(v,(1.05/(L+.05),f"{m//60:02}:{m%60:02}"))
            print(w,s,"lägsta kontrast %.2f kl %s"%v,"OK" if v[0]>=4.5 else "FÖR LÅG"); await g.close()
        await asyncio.gather(*[en(w,h,s) for w,h in((390,844),(1920,1080)) for s in("hem","bon")]); await b.close()
asyncio.run(main())
