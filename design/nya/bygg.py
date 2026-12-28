#!/usr/bin/env python3
"""Bygger design/nya till en enda fil: design/ut/nya.html."""
import base64, json, pathlib, subprocess
H = pathlib.Path(__file__).resolve().parent; R = H.parents[1]; F = R / "app/fonts"
b64 = lambda p: base64.b64encode(p.read_bytes()).decode()
app = subprocess.run(["node", str(H / "bunt.mjs")], capture_output=True, text=True, check=True).stdout
typ = [f'@font-face{{font-family:"{n}";src:url(data:font/{f[-5:].strip(".") if f.endswith("woff2") else "ttf"};base64,{b64(F / f)});font-display:block}}' for n, f in [("Hafs", "UthmanicHafs1Ver13.ttf"), ("Amiri", "amiri-400-arabic.woff2"), ("AmiriLatin", "amiri-400-latin.woff2")]]
ljud = {f"{int(p.stem[:3])}:{int(p.stem[3:])}": "data:audio/mpeg;base64," + b64(p) for p in sorted((H.parent / "bas").glob("*.mp3"))}
s = (H / "sida.html").read_text()
for k, v in {"TYPSNITT": "\n".join(typ), "STIL": (H / "stil.css").read_text(), "DATA": f'<script type="application/json" id="d-ljud">{json.dumps(ljud)}</script><script type="text/plain" id="d-koran">{b64(H / "koran.gz")}</script>', "APP": app}.items():
    assert s.count("{{" + k + "}}") == 1; s = s.replace("{{" + k + "}}", v)
ut = H.parent / "ut/nya.html"; ut.parent.mkdir(exist_ok=True); ut.write_text(s); print(ut, len(s) // 1024, "kB, appen", len(app) // 1024, "kB")
