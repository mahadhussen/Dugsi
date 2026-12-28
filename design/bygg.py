#!/usr/bin/env python3
"""Bygger design/<riktning>/kalla.html till en fristående design/ut/<bokstav>.html.
Platser i källan: {{TYPSNITT}} (i <style>), {{DATA}} och {{BAS}} (före egen kod)."""
import base64, json, pathlib, sys
H = pathlib.Path(__file__).resolve().parent; F = H.parent / "app/fonts"
b64 = lambda p: base64.b64encode(p.read_bytes()).decode()
def ansikte(namn, fil, vikt="400", omfang=None):
    t = {".woff2": "font/woff2", ".ttf": "font/ttf"}[fil.suffix]
    return f'@font-face{{font-family:"{namn}";src:url(data:{t};base64,{b64(fil)});font-weight:{vikt};font-display:block{";unicode-range:"+omfang if omfang else ""}}}'
def bygg(mapp):
    k = H / mapp; s = (k / "kalla.html").read_text()
    typ = [ansikte("Hafs", F / "UthmanicHafs1Ver13.ttf"), ansikte("Amiri", F / "amiri-400-arabic.woff2"), ansikte("AmiriLatin", F / "amiri-400-latin.woff2")]
    egna = sorted((k / "typsnitt").glob("*.woff2")) if (k / "typsnitt").exists() else []
    for f in egna:                       # typsnitt/<Namn>__<vikt>.woff2, t.ex. Nunito__200-1000.woff2
        namn, vikt = f.stem.split("__"); typ.append(ansikte(namn.replace("_", " "), f, vikt.replace("-", " ")))
    if not egna: typ.append(ansikte("Nunito", F / "nunito-latin.woff2", "200 1000"))
    ljud = {f"112:{i}": "data:audio/mpeg;base64," + b64(H / f"bas/11200{i}.mp3") for i in range(1, 5)}
    data = (H / "bas/data.json").read_text().replace("</", "<\\/")
    for plats in ("{{TYPSNITT}}", "{{DATA}}", "{{BAS}}"):
        assert s.count(plats) == 1, f"{mapp}: {plats} ska finnas exakt en gång"
    s = s.replace("{{TYPSNITT}}", "\n".join(typ))
    s = s.replace("{{DATA}}", f'<script type="application/json" id="dugsi-data">{data}</script><script type="application/json" id="dugsi-ljud">{json.dumps(ljud)}</script>')
    s = s.replace("{{BAS}}", "<script>" + (H / "bas/bas.js").read_text() + "</script>")
    (H / "ut").mkdir(exist_ok=True); ut = H / "ut" / (mapp[0] + ".html"); ut.write_text(s); print(ut, len(s) // 1024, "kB")
for m in sys.argv[1:] or [p.name for p in H.glob("*") if (p / "kalla.html").exists()]: bygg(m)
