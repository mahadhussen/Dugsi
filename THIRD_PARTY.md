# Third-party data, models and libraries

Everything Dugsi is built from, what it is used for, and the licence it comes
under. Reviewed 2026-09 when the recitation-analysis features were built. The
same list is shown to users at `/about`.

Rule of thumb applied: only permissive licences (MIT, Apache-2.0, ISC, OFL,
CC BY) or public archives with attribution. **No GPL/AGPL code** is copied into
this repository (for example `quran/quran_android` is GPL-3.0 and was looked at
only for ideas, never code). **No copyrighted translation** is added beyond the
one already shipped (Saheeh International, used unmodified and non-commercially
with attribution); the Swedish Bernström translation is copyrighted and was
deliberately *not* added.

## Quran text and translation

| Source | Used for | Licence / terms | Obligations we meet |
|---|---|---|---|
| [Tanzil Project](https://tanzil.net) | Transliteration (via quran-json); Saheeh International translation, straight from [en.sahih](https://tanzil.net/trans/en.sahih) with `scripts/build-english.py`, locked by SHA-256 | CC BY 3.0, text may not be modified, must link to tanzil.net | Verbatim text, attribution + link on `/about` |
| [Tanzil Quran metadata 1.0](https://tanzil.net/docs/quran_metadata) | Where each of the 30 juz begins (`lib/quran/juz.ts`) | Copyright (C) 2008-2009 Tanzil.info, CC BY 3.0 | Copied unchanged by script, attribution + link on `/about` |
| [The Noble Qur'an Encyclopedia](https://quranenc.com) | Uthmani text, Hafs (via quran-json) | Free with attribution | Attribution on `/about`; corpus locked by SHA-256 in CI |
| [risan/quran-json](https://github.com/risan/quran-json) | JSON packaging | MIT | Attribution |
| [The Noble Qur'an Encyclopedia](https://quranenc.com/en/home/about) | Swedish translation, Rowwad Translation Center (`swedish_rwwad`, version 1.0.2) and Somali, Abdullah Hasan Yaqoub (`somali_yacob`, version 1.0.28) | Re-publishing allowed: unchanged, publisher and QuranEnc.com named, version stated and kept up to date, no inappropriate advertisements | Text and notes verbatim, locked by SHA-256 (`test/translations.test.ts`); named with version in Options and on `/about`; no ads. New versions: `scripts/build-translations.py` |
| Saheeh International | English translation | © Abul-Qasim Publishing; distributed by Tanzil for non-commercial use | Non-commercial app, unmodified, attributed |

## Typeface and page layout

| Source | Used for | Licence / terms | Obligations we meet |
|---|---|---|---|
| [King Fahd Glorious Qur'an Printing Complex](https://fonts.qurancomplex.gov.sa/) — *KFGQPC HAFS Uthmanic Script* v0.13 (`app/fonts/UthmanicHafs1Ver13.ttf`, SHA-256 `5e3147…81e84`, copied byte for byte from [mustafa0x/qpc-fonts](https://github.com/mustafa0x/qpc-fonts) @ `8a4f39d`) | The Quran text typeface, so every letter and mark reads as in the printed Madinah mushaf | Embedded EULA: "Permission is hereby granted, Free of Cost, to any person obtaining a copy of this Font … the rights to Use, Copy, Distribute", provided the font is not sold, modified, altered, translated, reverse engineered, decompiled or disassembled | Shipped unmodified (Next.js only copies the file under a hashed name); never sold; credited on `/about` |
| King Fahd Complex — Word document of the Hafs mushaf (`UthmanicHafs v22.docx`, same repository) | The 604-page, 15-line page layout in `lib/quran/layout/` (which word sits on which line), rebuilt with `scripts/build-mushaf-layout.py` | The Complex distributes its mushaf text files for free use; only the line and page positions are derived, the words shown are Dugsi's own corpus | Credited on `/about`; the document itself is not redistributed |

## Dua and adhkar

| Source | Used for | Licence | Obligations |
|---|---|---|---|
| [hisnmuslim.com](https://www.hisnmuslim.com) — *Hisn al-Muslim* (Fortress of the Muslim) by Saʿid ibn ʿAli ibn Wahf al-Qahtani | All 267 items in 132 chapters: Arabic, transliteration and English (shipped, with corrections listed in `scripts/dua/overrides.mjs`), and the recordings (streamed at play time, never copied or re-hosted) | **No licence is stated on the site.** This is the one source here without written terms; see NEEDS-DECISION in `WORKLOG.md` | Attribution on `/about` and on the page |
| [fitrahive/dua-dhikr](https://github.com/fitrahive/dua-dhikr) @ `326251f` | Cross-checking only; nothing is shipped from it | MIT | None |

## Audio and timing data

| Source | Used for | Licence | Obligations |
|---|---|---|---|
| [EveryAyah.com](https://everyayah.com) | Verse audio for every Sheikh (streamed at play time, never copied or re-hosted; a listener may save a surah into their own browser cache for offline listening, as any web page is cached) | Free public archive | Attribution |
| [MP3Quran.net](https://mp3quran.net) | Whole-surah recordings plus verse timings from their documented `ayat_timing` API (33 Sheikhs, fixed recording ids in `lib/listen/surah-timing.ts`), so a surah plays as one file with no pause between verses; and Sheikhs never published ayah by ayah (Al Zain Mohammad Ahmad). Read and streamed in the listener's browser, never copied or re-hosted | Free public archive | Attribution |
| [cpfair/quran-align](https://github.com/cpfair/quran-align) | Word-level timestamps for Alafasy, Husary Muallim, Shuraim, Minshawi (`lib/quran/timings/`) | CC BY 4.0 | Attribution on `/about`; only ayat whose segmentation matched our text were kept (≈99%). Sudais data in the release is corrupt and was skipped; reciters whose EveryAyah bitrate differs from ours were skipped too, so timings always match the audio we play |

## Tajweed rules

| Source | Used for | Licence | Obligations |
|---|---|---|---|
| [cpfair/quran-tajweed](https://github.com/cpfair/quran-tajweed) | Where each tajweed rule falls (`lib/quran/rules/`), which colours the page | CC BY 4.0 | Attribution and "changed" on `/about`. Changes: positions moved from character offsets in the Tanzil text to Dugsi's word positions; a rule across two words kept on the word where it starts; the two-letter merges (mutajanisayn, mutaqaribayn) counted as idgham; yā Ādam and the first madd of hāʾulāʾ changed to munfasil and tabūʾa (5:29) and latanūʾu (28:76) to muttasil; the muttasil of 17:7 and 30:10 added; some sun, moon and Allah lāms corrected |
| [Tanzil Project](https://tanzil.net), *Uthmani* text | The text cpfair's positions are counted in; used to build the table, neither shipped nor shown | CC BY 3.0 | Attribution and link on `/about` |

## Speech and AI models (all run on the device)

| Source | Stars | Used for | Licence |
|---|---|---|---|
| [openai/whisper](https://github.com/openai/whisper) | ~97k | Speech recognition family | MIT |
| [tarteel-ai/whisper-tiny-ar-quran](https://huggingface.co/tarteel-ai/whisper-tiny-ar-quran) | — | The listening model while reciting (on the device), through the community ONNX export [`Sharjeelbaig/whisper-tiny-ar-quran-onnx`](https://huggingface.co/Sharjeelbaig/whisper-tiny-ar-quran-onnx) pinned to revision `cd93bde`; graphs used: `encoder_model.onnx` (SHA-256 `f0c604c7…c5b5c8`) and `decoder_model_merged_quantized.onnx` (`06a5c440…f652`) | Apache-2.0 |

| [rabah2026/wav2vec2-large-xlsr-53-arabic-quran-v_final](https://huggingface.co/rabah2026/wav2vec2-large-xlsr-53-arabic-quran-v_final) | — | The vowel model on a computer (on the device): scores each short vowel against the audio, `lib/follow/vowel-judge.ts`. Through the community 4-bit ONNX export [`mostafanewir70/quran-recitation-ctc-onnx`](https://huggingface.co/mostafanewir70/quran-recitation-ctc-onnx) pinned to revision `f90650a`; graph used: `onnx/model_q4.onnx` (SHA-256 `9b17e04f…1845a587`; the browser fetches the pinned revision and does not check the bytes itself, `scripts/eval/vowels.ts` checks the copy it measures). Base: `jonatasgrosman/wav2vec2-large-xlsr-53-arabic` ← `facebook/wav2vec2-large-xlsr-53` | Apache-2.0 at the revision and in the export used. The author changed the repository to CC BY-NC 4.0 on 2026-12-10 (`4fa02a0`, only the licence line changed); its training corpus names both Apache-2.0 and CC BY-NC-SA 4.0. Dugsi is free and non-commercial; see NEEDS-DECISION 9 in `WORKLOG.md` |
| [Hisnlabs/tajweed-v2](https://huggingface.co/Hisnlabs/tajweed-v2) @ `b3b0503d` | — | The tajweed ear (on the device): writes recitation in 42 phonetic signs, judged by `lib/tajweed/judge.ts`. Served by Dugsi as `public/models/tajweed-v2-u8.onnx` (25 902 608 bytes, SHA-256 `20c5a33a…1edbb97`), **changed**: made from the publisher's fp32 graph with MatMul and Gemm in 8 bits (`scripts/tajweed/quantize.py`) | Apache-2.0; the licence goes with the file, `public/models/LICENSE-tajweed-v2.txt`, with the change stated |
| [obadx/quran-transcript](https://github.com/obadx/quran-transcript) 0.6.4 | — | How every word sounds in Hafs, in those signs: `public/sounds/*.json`, written once by `scripts/tajweed/build-sounds.py`, which changes the name of the rule at some places (a meem before bāʾ is ikhfāʾ shafawī, not iqlāb; five madds; three others) but no sound; the program itself is not shipped | MIT; notice in `public/sounds/NOTICE.txt` |
| [Tanzil Project](https://tanzil.net), *Simple Plain* text, through the model's `quran_text.txt` (same repository, revision `b03a268`) | — | The Quran with full vowel marks in the spelling the model was trained on; split into words, no letter or mark changed, in `lib/quran/ctc/*.json` (`scripts/build-ctc-text.ts`). Compared with Tanzil's file: the same 6236 verses, apart from pause marks and the basmala before a surah (left out) and a tatweel under some dagger alifs. Never shown, only scored against | CC BY 3.0, text may not be modified, notice kept in `lib/quran/ctc/NOTICE.txt`, link on `/about` |

Replaced 2026-10-25 and why (measured, see `WORKLOG.md`): `YunusZJ/whisper-base-ar-quran-ONNX` could not load (no fp16 decoder, a 315 MB "quantised" one), so the app silently fell back to general `Xenova/whisper-tiny`, which cannot hear Quran ("المستطيع" for "المستقيم"). Silero VAD and `@ricky0123/vad-web` are gone: the pause detector in `lib/listen/segmenter.ts` gives hesitations and auto-stop, and a second ONNX runtime on the page went with them.

## Libraries loaded at runtime from a CDN

| Source | Stars | Licence |
|---|---|---|
| [huggingface/transformers.js](https://github.com/huggingface/transformers.js) | ~16k | Apache-2.0 |
| [microsoft/onnxruntime](https://github.com/microsoft/onnxruntime) (onnxruntime-web) | ~15k | MIT |

## npm dependencies

Next.js (MIT), React (MIT), Tailwind CSS (MIT), react-virtuoso (MIT),
@supabase/supabase-js (MIT), adhan (MIT).

## Typefaces in `app/fonts`

| Typeface | Used for | Licence |
|---|---|---|
| Nunito, the Nunito Project Authors | The interface | SIL OFL 1.1, `OFL-nunito.txt` |
| Amiri, the Amiri Project Authors | Arabic in the interface | SIL OFL 1.1, `OFL-amiri.txt` |
| Amiri Quran, the Amiri Quran Project Authors | The basmala glyph, and the fallback while the Complex's typeface loads | SIL OFL 1.1, `OFL-amiri-quran.txt` |

The files are the ones Google Fonts serves, unchanged, one per script. They are in the
repository so that a build does not depend on Google answering.

## Things we looked at and did not use

- **quran/quran_android** (GPL-3.0): copying code would force Dugsi under GPL.
- **quran.com API v4**: requires OAuth client credentials and terms of use; not needed since the text is shipped.
- **Bernström Swedish translation** (in fawazahmed0/quran-api): copyrighted, no redistribution licence. Zetterstéen (d. 1953) is public domain but was not vetted for text quality yet.
- **KFGQPC per-page QCF fonts** (one font per mushaf page): same licence as the text font, but 604 files; the text font plus the printed line layout gives the same page without the download.

## Recommendation for this repository's own licence

The repository has no `LICENSE` file, which legally means "all rights reserved"
by the author. If you want others to be able to use or contribute, add an MIT
licence (compatible with everything above). That is your decision as the owner.
