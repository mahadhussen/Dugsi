#!/usr/bin/env python3
"""Koranens ord: rätt text, rätt antal och rätt ordning på skärmen. ordning.py <version> <bredd> <storlek>"""
import asyncio, os, pathlib, sys
from playwright.async_api import async_playwright
H = pathlib.Path(__file__).resolve().parent.parent; V, W, S = map(int, sys.argv[1:4])
J = """async([v,s])=>{const K=Prov.K,fel=[];let ord=0,sidor=0,klippt=0;const vanta=()=>new Promise(r=>requestAnimationFrame(()=>r()));
const ratt=(rot,krav,namn)=>{const o=[...rot.querySelectorAll('.o')];const t=o.map(e=>e.textContent).join(' ');if(t!==krav)fel.push(namn+' TEXT');ord+=o.length;let f=null;for(const e of o){const r=e.getBoundingClientRect(),b=r.bottom,m=(r.left+r.right)/2;if(f){const nyrad=b>f.b+f.h*.5;if(!nyrad&&m>=f.m)fel.push(namn+' ORDNING '+e.textContent);if(b<f.b-f.h*.5)fel.push(namn+' UPPÅT '+e.textContent)}f={b,m,h:r.height}}};
if(v===2){const N=innerWidth>=900?2:1;for(let p=1;p<=604;p+=N){const f=K.koran().sidor[p-1].find(x=>Array.isArray(x[0]))[0];location.hash='las-'+f[0]+'-'+f[1];await new Promise(r=>setTimeout(r,0));await vanta();
 // hoppa till exakt sidan
 for(const b of document.querySelectorAll('.blad')){const q=+b.dataset.sida;sidor++;const krav=K.koran().sidor[q-1].filter(x=>Array.isArray(x[0])).flat().flatMap(([s,a,x,y])=>K.vers(s,a).ord.slice(x,y)).join(' ');ratt(b,krav,'sida '+q);const t=b.querySelector('.tr');if(s<2){const B=b.getBoundingClientRect();for(const e of t.querySelectorAll('.o,.m')){const r=e.getBoundingClientRect();if(r.left<B.left-1||r.right>B.right+1){klippt++;break}}if(t.scrollHeight>t.clientHeight+3)klippt++}}}
}else for(const s of [1,2,9,18,36,55,67,78,100,108,112,113,114]){location.hash='las-'+s+'-1';await new Promise(r=>setTimeout(r,60));await vanta();sidor++;document.querySelectorAll('.koran,.rader>.v').forEach(e=>e.style.contentVisibility='visible');for(let a=1;a<=K.antal(s);a++)ratt(document.querySelector(`[data-sv="${s}:${a}"]`),K.vers(s,a).ord.join(' '),s+':'+a)}
return {sidor,ord,klippt,fel:fel.length,exempel:fel.slice(0,4)}}"""
async def stang(b):
    """Chrome hänger ibland när det stängs."""
    try: await asyncio.wait_for(b.close(), 5)
    except Exception: pass
    __import__("sys").stdout.flush(); os._exit(0)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome"); g = await b.new_page(viewport={"width": W, "height": {390: 844, 360: 640, 1366: 768, 1920: 1080, 2560: 1300}[W]})
        await g.goto((H / "ut/nya.html").as_uri()); await g.wait_for_timeout(700); await g.evaluate("([v,s])=>{Prov.inst.storlek=s;Prov.v(v)}", [V, S]); print(V, W, S, await g.evaluate(J, [V, S]), flush=True); await stang(b)
asyncio.run(main())
