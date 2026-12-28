import asyncio,pathlib,sys
from playwright.async_api import async_playwright
U=(pathlib.Path(__file__).resolve().parent.parent/"ut/nya.html").as_uri()
async def m():
    async with async_playwright() as p:
        b=await p.chromium.launch(channel="chrome"); g=await b.new_page()
        g.on("pageerror",lambda e:print("FEL",str(e)[:300],(e.stack or "")[:600])); g.on("console",lambda e:print("K",e.text[:200])); await g.goto(U); await g.wait_for_timeout(1500); print(await g.evaluate("document.querySelector('#app').innerText.slice(0,300)")); await b.close()
asyncio.run(m())
