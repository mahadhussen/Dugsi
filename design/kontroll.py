#!/usr/bin/env python3
"""Mäter en byggd riktning: python3 design/kontroll.py a [bildmapp]. Skärmarna nås med #hem #lyssna #ova #dua #bon."""
import asyncio, pathlib, sys
from PIL import Image
from playwright.async_api import async_playwright
H = pathlib.Path(__file__).resolve().parent; R = sys.argv[1]; D = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else H / "ut/bilder"); D.mkdir(parents=True, exist_ok=True)
URL = (H / f"ut/{R}.html").as_uri(); S = ["hem", "koranen", "lyssna", "ova", "dua", "bon"]; fel = []
M = """()=>{const syns=e=>{const r=e.getBoundingClientRect();if(r.width<2||r.height<2||r.top>=innerHeight||r.bottom<=0||r.left>=innerWidth||r.right<=0)return false;for(let p=e;p;p=p.parentElement){const s=getComputedStyle(p);if(s.visibility==='hidden'||s.display==='none'||+s.opacity<.05||p.inert)return false}return true};
const k=[...document.querySelectorAll('a,button,input,select,[role=button]')].filter(syns);let ord=0,minst=99,minsta='';const w=document.createTreeWalker(document.body,4);let L=innerWidth,Rr=0;
while(w.nextNode()){const t=w.currentNode.textContent.trim(),e=w.currentNode.parentElement;if(!t||['SCRIPT','STYLE','TITLE','DESC'].includes(e.tagName)||!syns(e))continue;ord+=t.split(/\\s+/).length;const g=document.createRange();g.selectNodeContents(w.currentNode);const r=g.getBoundingClientRect();if(r.width<2||r.height<2||r.height*r.width<9)continue;L=Math.min(L,r.left);Rr=Math.max(Rr,r.right);const f=e.closest('svg')?r.height*.8:parseFloat(getComputedStyle(e).fontSize);if(f<minst){minst=f;minsta=t.slice(0,30)}}
for(const e of k){const r=e.getBoundingClientRect();L=Math.min(L,r.left);Rr=Math.max(Rr,r.right)}
return {val:k.length,ord,minstText:+minst.toFixed(1),minsta,sma:k.filter(e=>{const r=e.getBoundingClientRect();return r.width<48||r.height<48}).map(e=>(e.getAttribute('aria-label')||e.textContent.trim()).slice(0,24)+' '+Math.round(e.getBoundingClientRect().width)+'x'+Math.round(e.getBoundingClientRect().height)),namnlosa:k.filter(e=>!(e.getAttribute('aria-label')||e.getAttribute('aria-labelledby')||e.textContent.trim())).length,bredd:+((Rr-L)/innerWidth).toFixed(2),sidled:document.documentElement.scrollWidth>innerWidth+1}}"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome")
        async def sida(w, h, u="", **k):
            c = await b.new_context(viewport={"width": w, "height": h}, **k); g = await c.new_page()
            g.on("pageerror", lambda e: fel.append(f"sidfel {w}: {e}")); g.on("console", lambda m: m.type == "error" and fel.append(f"konsol {w}: {m.text[:160]}"))
            await g.goto(URL + u); return g
        async def matt(w, h, tid):
            g = await sida(w, h, f"?tid={tid}#hem", has_touch=w < 700); await g.wait_for_timeout(1600)
            for s in S:
                await g.evaluate("s=>{location.hash=s}", s); await g.wait_for_timeout(1500); m = await g.evaluate(M)
                await g.screenshot(path=D / f"{R}-{w}-{s}.png"); print(f"{w:>4} {s:<7}", m)
            await g.context.close()
        async def dygn():
            g = await sida(390, 844, "?tid=03:00#hem")
            for t in ("06:50", "09:05", "12:40", "15:20", "16:30", "22:00"):
                h, m = map(int, t.split(":")); await g.evaluate("m=>Dugsi.sattTid(m)", h * 60 + m); await g.wait_for_timeout(1500); await g.screenshot(path=D / f"{R}-dygn-{t[:2]}.png")
            await g.context.close()
        async def bilder():
            c = await b.new_context(viewport={"width": 390, "height": 844}); g = await c.new_page(); cdp = await c.new_cdp_session(g); await cdp.send("Emulation.setCPUThrottlingRate", {"rate": 4})
            await g.goto(URL + "?tid=16:30#hem"); await g.wait_for_timeout(2500)
            r = await g.evaluate("""async()=>{const t=[];let a=performance.now();const slut=a+5000;const s=['lyssna','hem','dua','hem','ova','hem'];let i=0;const iv=setInterval(()=>{location.hash=s[i++%6]},800);while(performance.now()<slut){await new Promise(requestAnimationFrame);const n=performance.now();t.push(n-a);a=n}clearInterval(iv);t.sort((x,y)=>x-y);return {bilderPerSek:Math.round(t.length/5),p95:Math.round(t[Math.floor(t.length*.95)]),varst:Math.round(t.at(-1))}}""")
            print("fart vid 4x långsammare processor", r); await c.close()
        async def utan():
            c = await b.new_context(viewport={"width": 390, "height": 844}, java_script_enabled=False); g = await c.new_page(); await g.goto(URL); await g.screenshot(path=D / f"{R}-utan-skript.png"); await c.close()
        await matt(390, 844, "16:30"); await matt(1920, 1080, "09:30"); await asyncio.gather(matt(360, 640, "12:40"), matt(844, 390, "22:00")); await matt(2560, 1300, "15:20"); await asyncio.gather(dygn(), utan()); await bilder()
        await b.close()
    def rad(namn, filer, st):
        m = Image.new("RGB", (len(filer) * (st[0] + 8), st[1]), "red")
        for i, f in enumerate(filer): m.paste(Image.open(D / f).convert("RGB").resize(st), (i * (st[0] + 8), 0))
        m.save(D / f"{R}-{namn}.png")
    rad("OVERSIKT-telefon", [f"{R}-390-{s}.png" for s in S], (390, 844)); rad("OVERSIKT-dygn", [f"{R}-dygn-{t}.png" for t in ("06", "09", "12", "15", "16", "22")] + [f"{R}-utan-skript.png"], (312, 675))
    rad("OVERSIKT-dator", [f"{R}-1920-{s}.png" for s in S[:3]], (800, 450)); rad("OVERSIKT-dator2", [f"{R}-1920-{s}.png" for s in S[3:]] + [f"{R}-2560-hem.png"], (800, 450))
    rad("OVERSIKT-liten", [f"{R}-360-{s}.png" for s in S], (360, 640)); rad("OVERSIKT-liggande", [f"{R}-844-{s}.png" for s in S[:3]], (844, 390))
    print("FEL:", fel or "inga")
asyncio.run(main())
