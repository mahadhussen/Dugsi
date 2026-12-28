#!/usr/bin/env python3
"""Lägger kontrollbilder i ett ark: ark.py <bredd> <version> [skärmar]"""
import pathlib, sys
from PIL import Image
D = pathlib.Path(__file__).resolve().parent.parent / "ut/bilder/nya"; w, v = sys.argv[1:3]; S = sys.argv[3:] or ["hem", "koranen", "las-1-3", "las-2-255", "dua", "bon"]
b = [Image.open(D / f"{v}-{w}-{s}.png") for s in S]; k = 6 if int(w) < 800 else 2; f = 1 if int(w) < 800 else 960 / int(w); b = [i.resize((int(i.width * f), int(i.height * f))) for i in b]; W, HH = b[0].size
a = Image.new("RGB", (W * min(k, len(b)) + 10 * k, (HH + 10) * -(-len(b) // k)), "#c33"); [a.paste(i, ((n % k) * (W + 10), n // k * (HH + 10))) for n, i in enumerate(b)]; a.save(D / f"ark-{v}-{w}.png"); print(D / f"ark-{v}-{w}.png", a.size)
