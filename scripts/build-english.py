#!/usr/bin/env python3
"""Write the English (Saheeh International, as Tanzil distributes it) into
lib/quran/data/*.json and lib/quran/fatiha.ts, word for word and mark for mark.

    curl -o en.sahih.txt https://tanzil.net/trans/en.sahih
    python3 scripts/build-english.py en.sahih.txt

Only `translation` is touched: the script stops if anything else would change.
"""
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent / "lib" / "quran"
text = {}
for line in open(sys.argv[1], encoding="utf-8"):
    parts = line.rstrip("\r\n").split("|", 2)
    if len(parts) == 3 and parts[0].isdigit():
        text[int(parts[0]), int(parts[1])] = parts[2]
assert len(text) == 6236 and all(text.values()), len(text)


def dump(d):
    return json.dumps(d, ensure_ascii=False, separators=(",", ":"))


for s in range(2, 115):
    path = ROOT / "data" / f"{s}.json"
    raw = path.read_text(encoding="utf-8")
    data = json.loads(raw)
    assert dump(data) == raw.rstrip("\n"), f"{path} is not written as expected"
    for v in data["verses"]:
        v["translation"] = text[s, v["n"]]
    path.write_text(dump(data) + raw[len(raw.rstrip("\n")):], encoding="utf-8")

path = ROOT / "fatiha.ts"
verse = iter(range(1, 8))
new, n = re.subn(
    r'translation:\s*"(?:[^"\\]|\\.)*",',
    lambda _: f"translation: {json.dumps(text[1, next(verse)], ensure_ascii=False)},",
    path.read_text(encoding="utf-8"),
)
assert n == 7, n
path.write_text(new, encoding="utf-8")
