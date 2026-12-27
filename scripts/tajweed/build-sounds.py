"""Writes public/sounds/<surah>.json: how every word of the Quran sounds, in the
tajweed model's signs, in four forms (lib/tajweed/sound-text.ts reads them):
  m  in the middle of a breath      s  the reciter stops after it
  b  a breath begins on it          e  both
and, in each form, where each rule lies: [rule, from, to).

The writing comes from quran-transcript (MIT, 0.6.4) through imam.py in the
model's own repository (Hisnlabs/tajweed-v2 @ b3b0503d, Apache-2.0). For every
verse, random breaths are put together from the forms and compared with what
the program writes for the whole breath; any difference is printed.

  pip install quran-transcript==0.6.4
  python scripts/tajweed/build-sounds.py <folder with imam.py> [surah ...]
"""
import functools, json, random, sys
from pathlib import Path

sys.path.insert(0, sys.argv[1])
import imam
from quran_transcript import Aya

OUT = Path(__file__).resolve().parents[2] / "public/sounds"
KIND = {"NormalMaddRule": "madd2", "MonfaselMaddRule": "munfasil", "MottaselMaddRule": "muttasil", "MottaselMaddPauseRule": "muttasil",
        "LazemMaddRule": "lazim", "AaredMaddRule": "aared", "LeenMaddRule": "leen"}


@functools.lru_cache(20000)
def sound(words):
    r = imam.expected(list(words), imam.default_moshaf(madd_monfasel_len=4, madd_mottasel_len=4, madd_mottasel_waqf=4, madd_aared_len=4))
    units = []
    for u in r.units:  # a madd written with two signs is marked in two pieces
        if units and u.kind == "madd" == units[-1].kind and units[-1].e == u.s and units[-1].char == u.char:
            units[-1].e = u.e
        else:
            units.append(u)
    r.units = units
    return r


def form(r, k):
    a, b = r.spans[k]
    before = r.spans[k - 1][1] if k else 0
    b = b if k + 1 < len(r.words) else len(r.phonemes)
    a = min(a, before) if r.spans[k][1] > r.spans[k][0] else before
    b = max(b, a)
    return [r.phonemes[a:b], [[KIND.get(u.rule) or u.kind, u.s - a, u.e - a] for u in r.units if a <= u.s < b]]


def forms(w):
    whole, out = sound(tuple(w)), []
    for k in range(len(w)):
        f = {"m": form(whole, k)}
        if k < len(w) - 1:
            f["s"] = form(sound(tuple(w[max(0, k - 2):k + 1])), min(k, 2))
        if k:
            f["b"] = form(sound(tuple(w[k:k + 3])), 0)
            f["e"] = form(sound(tuple(w[k:k + 1])), 0)
        out.append(f)
    return out


def together(f, a, b):
    n = len(f)
    if a == b:
        return f[a]["e" if a else ("s" if n > 1 else "m")][0]
    return "".join(f[k]["b" if k == a and a else "s" if k == b and b < n - 1 else "m"][0] for k in range(a, b + 1))


random.seed(3)
tried = 0
for s in [int(x) for x in sys.argv[2:]] or range(1, 115):
    verses = []
    for v in range(1, Aya(s, 1).get().num_ayat_in_sura + 1):
        w = Aya(s, v).get().uthmani.split()
        f = forms(w)
        verses.append(f)
        for _ in range(6):
            i = random.randrange(len(w))
            j = random.randrange(i, len(w))
            tried += 1
            if together(f, i, j) != sound(tuple(w[i:j + 1])).phonemes:
                print("differs", s, v, i + 1, j + 1)
    (OUT / f"{s}.json").write_text(json.dumps(verses, ensure_ascii=False, separators=(",", ":")))
print(tried, "breaths compared")
