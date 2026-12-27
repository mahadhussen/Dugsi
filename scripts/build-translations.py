"""Fetch the translations from The Noble Qur'an Encyclopedia (quranenc.com).

Their terms: re-publishing is allowed when nothing is changed, the publisher
and QuranEnc.com are named, the version is stated and kept up to date. So the
text is written exactly as their API gives it, with its notes, and the version
goes into versions.json, which the app shows.

    python3 scripts/build-translations.py

Writes lib/quran/translations/{sv,so}/{surah}.json: one [text] or [text, notes]
per verse. After a new version, update the checksums in test/translations.test.ts.
"""
import concurrent.futures
import json
import pathlib
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent / "lib" / "quran"
API = "https://quranenc.com/api/v1"
KEYS = {"sv": "swedish_rwwad", "so": "somali_yacob"}
COUNTS = [m["ayahCount"] for m in json.loads((ROOT / "surahs-meta.json").read_text("utf-8"))]


def get(path):
    req = urllib.request.Request(f"{API}/{path}", headers={"User-Agent": "Mozilla/5.0"})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.load(r)
        except OSError:
            if attempt == 3:
                raise


def surah(key, n):
    rows = get(f"translation/sura/{key}/{n}")["result"]
    assert [int(v["aya"]) for v in rows] == list(range(1, COUNTS[n - 1] + 1)), (key, n)
    assert all(v["translation"].strip() for v in rows), (key, n)
    return [[v["translation"], v["footnotes"]] if v.get("footnotes") else [v["translation"]] for v in rows]


def main():
    listed = {t["key"]: t for t in get("translations/list")["translations"]}
    out = ROOT / "translations"
    for lang, key in KEYS.items():
        (out / lang).mkdir(parents=True, exist_ok=True)
        with concurrent.futures.ThreadPoolExecutor(6) as pool:
            for n, rows in zip(range(1, 115), pool.map(lambda n: surah(key, n), range(1, 115))):
                (out / lang / f"{n}.json").write_text(json.dumps(rows, ensure_ascii=False, separators=(",", ":")), "utf-8")
    versions = {lang: {"key": key, "version": listed[key]["version"]} for lang, key in KEYS.items()}
    (out / "versions.json").write_text(json.dumps(versions, indent=2) + "\n", "utf-8")


if __name__ == "__main__":
    main()
