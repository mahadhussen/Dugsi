import { translationOf } from "@/lib/quran/translations";
import Link from "next/link";
import { BUILD_VERSION } from "@/lib/version";
import PageHeader from "@/components/PageHeader";
import { VOWELS_MEASURED } from "@/lib/listen/vowel-measured";
import { TAJWEED_EDGES, TAJWEED_MEASURED } from "@/lib/tajweed/measured";

export const metadata = {
  title: "Dugsi — About, sources & licences",
  description:
    "What Dugsi is built from: the Quran text, translations, recitation audio, word timings, speech models and open-source libraries, with their licences.",
};

interface Source {
  name: string;
  what: string;
  licence: string;
  url: string;
  note?: string;
}

const DATA: Source[] = [
  {
    name: "Tanzil Project",
    what: "The Saheeh International English translation, the transliteration (via quran-json), and where each juz begins (Quran metadata 1.0). Also the Quran text with full vowel marks that the vowel checker compares your voice with (Tanzil Quran Text, Simple Plain, Version 1.1); that text is never shown.",
    licence: "Copyright (C) 2007-2026 Tanzil Project. Creative Commons Attribution 3.0 — text must stay unmodified and link back to tanzil.net",
    url: "https://tanzil.net",
    note: "Dugsi shows the text verbatim; nothing is edited.",
  },
  {
    name: "The Noble Qur'an Encyclopedia (quranenc.com)",
    what: "Uthmani Quran text, Hafs ʿan ʿĀṣim (via quran-json).",
    licence: "Free to use with attribution",
    url: "https://quranenc.com",
  },
  {
    name: "Swedish and Somali translations (quranenc.com)",
    what: `What the verses mean. Svenska: ${translationOf("sv").by}. Soomaali: ${translationOf("so").by}.`,
    licence: "Re-publishing allowed: unchanged, with the publisher, QuranEnc.com and the version named",
    url: "https://quranenc.com/en/home/about",
    note: "The text and the translators' notes are shown exactly as published.",
  },
  {
    name: "quran-json by Risan Bagja Pradana",
    what: "The JSON packaging of the text and transliteration Dugsi ships.",
    licence: "MIT",
    url: "https://github.com/risan/quran-json",
  },
  {
    name: "Saheeh International",
    what: "English translation of the meanings of the Quran.",
    licence: "© Saheeh International / Abul-Qasim Publishing House — used unmodified, non-commercially, with attribution",
    url: "https://tanzil.net/trans/",
  },
  {
    name: "EveryAyah.com",
    what: "Verse-by-verse recitation audio for every Sheikh in the Listen page and the ▶ buttons. Streams from their servers at play time, with the next verse loaded ahead so the recitation never breaks. \"Save this surah to listen without internet\" keeps those files in your own browser\u2019s cache, on your device only.",
    licence: "Public archive of freely distributed recitations; Dugsi links and your browser caches, nothing is copied or re-hosted",
    url: "https://everyayah.com",
  },
  {
    name: "MP3Quran.net",
    what: "Whole-surah recordings with the start and end of every verse, from their documented public API (ayat_timing). Listening plays a surah as one recording, so nothing has to load between verses and there is no pause between them; tapping a verse or repeating one is a jump inside that recording. Also the source for Sheikhs only ever recorded as whole surahs, such as Al Zain Mohammad Ahmad. Everything is read and streamed in your browser.",
    licence: "Free public archive of freely distributed recitations; Dugsi links, nothing is copied or re-hosted",
    url: "https://mp3quran.net",
  },
  {
    name: "Wikipedia / Wikimedia Commons",
    what: "Reciter portraits in the reciter library are the thumbnails of each Sheikh's English Wikipedia article, fetched in your browser when the list opens.",
    licence: "Each image carries its own free licence (CC BY-SA or public domain); the portrait links to the article, where the file's author and licence are listed",
    url: "https://commons.wikimedia.org",
  },
  {
    name: "King Fahd Glorious Qur'an Printing Complex — HAFS Uthmanic Script typeface",
    what: "The Quran typeface, so every letter and mark reads exactly as in the printed Madinah mushaf. Shipped unmodified.",
    licence: "Free to use, copy and distribute; may not be sold or modified (the Complex's end-user licence)",
    url: "https://fonts.qurancomplex.gov.sa/",
  },
  {
    name: "King Fahd Glorious Qur'an Printing Complex — Madinah mushaf page layout",
    what: "Which word sits on which of the 15 lines of each of the 604 printed pages, taken from the Complex's own typeset document of the Hafs mushaf. The words themselves are Dugsi's verified text.",
    licence: "Free to use with attribution",
    url: "https://qurancomplex.gov.sa/",
  },
  {
    name: "quran-align by Collin Fair",
    what: "Word-level timestamps inside the EveryAyah recordings (Alafasy, Al-Husary Muallim, Ash-Shuraim, Al-Minshawi) — powers word highlighting while listening and 'hear the qari say just this word'.",
    licence: "Creative Commons Attribution 4.0",
    url: "https://github.com/cpfair/quran-align",
  },
  {
    name: "quran-tajweed by Collin Fair",
    what: "Where each tajweed rule falls, computed on the Tanzil Uthmani text: the colours on the page come from this table. Changed for Dugsi: the positions are moved onto Dugsi's own words, some madds are corrected (yā Ādam and hāʾulāʾ to munfaṣil, tabūʾa and latanūʾu to muttaṣil, two muttaṣil added), and a few sun, moon and Allah lāms are corrected.",
    licence: "Creative Commons Attribution 4.0 — changed",
    url: "https://github.com/cpfair/quran-tajweed",
  },
];

const DUA: Source[] = [
  {
    name: "Hisn al-Muslim, Fortress of the Muslim (Saʿid ibn ʿAli ibn Wahf al-Qahtani)",
    what: "All 267 duas in 132 chapters: Arabic, transliteration, English and the recordings, from hisnmuslim.com.",
    licence: "No licence is stated on the site. Shared there for every Muslim to use; Dugsi names the source and streams the recordings from it.",
    url: "https://www.hisnmuslim.com",
    note: "Dugsi corrected slips in the source text: missing words in the transliteration, wrong vowel signs, wrong words in the English. Every correction is listed in the code. Verses of the Quran come from the same text as the mushaf.",
  },
];

const MODELS: Source[] = [
  {
    name: "Whisper (OpenAI)",
    what: "The speech recognition model family behind the precise on-device check.",
    licence: "MIT",
    url: "https://github.com/openai/whisper",
  },
  {
    name: "whisper-tiny-ar-quran (Tarteel AI)",
    what: "Whisper tiny fine-tuned on Quranic recitation (7 % word error rate on recitation). It is what listens while you recite, on your device: your voice is cut at your pauses and each piece is heard by this model. Used unmodified through the community ONNX export Sharjeelbaig/whisper-tiny-ar-quran-onnx, pinned to one revision (cd93bde).",
    licence: "Apache-2.0",
    url: "https://huggingface.co/tarteel-ai/whisper-tiny-ar-quran",
  },
  {
    name: "wav2vec2-large-xlsr-53-arabic-quran (rabah2026)",
    what: `A second Quran model that checks the short vowels (fatha, kasra, damma) on a computer, on your device. It has no language model that corrects what it hears toward the text, but it was trained on correct recitation only, so it can still lean toward the right vowel. ${VOWELS_MEASURED} Used unmodified through the community 4-bit ONNX export mostafanewir70/quran-recitation-ctc-onnx, pinned to one revision (f90650a).`,
    licence: "Apache-2.0 at the revision used; the author changed later versions to CC BY-NC 4.0 (2026-12-10)",
    url: "https://huggingface.co/rabah2026/wav2vec2-large-xlsr-53-arabic-quran-v_final",
  },
  {
    name: "tajweed-v2 (Hisnlabs)",
    what: "Writes down how each sound was made and how long it was held, on your device; whether a tajweed rule was kept is then decided by plain arithmetic, not by the model. Changed for Dugsi: its matrix weights are stored in 8 bits so that it can run in a browser. Dugsi serves the file itself.",
    licence: "Apache-2.0",
    url: "https://huggingface.co/Hisnlabs/tajweed-v2",
  },
];

const LIBS: Source[] = [
  { name: "quran-transcript (obadx)", what: "Wrote out how every word of the Quran sounds in Hafs, which the tajweed check compares your voice with.", licence: "MIT", url: "https://github.com/obadx/quran-transcript" },
  { name: "Transformers.js (Hugging Face)", what: "Runs the Quran models in the browser, in background workers.", licence: "Apache-2.0", url: "https://github.com/huggingface/transformers.js" },
  { name: "ONNX Runtime Web (Microsoft)", what: "Runs the model (on the graphics chip where the browser allows it).", licence: "MIT", url: "https://github.com/microsoft/onnxruntime" },
  { name: "adhan-js (Batoul Apps)", what: "Prayer time calculation.", licence: "MIT", url: "https://github.com/batoulapps/adhan-js" },
  { name: "Amiri typeface (Khaled Hosny)", what: "Arabic in the interface, the basmala glyph, and the fallback while the mushaf typeface loads.", licence: "SIL Open Font License 1.1", url: "https://github.com/aliftype/amiri" },
  { name: "Nunito typeface (the Nunito Project Authors)", what: "The letters of the interface.", licence: "SIL Open Font License 1.1", url: "https://github.com/googlefonts/nunito" },
  { name: "Next.js, React, Tailwind CSS, react-virtuoso, Supabase JS", what: "The app framework and UI.", licence: "MIT / Apache-2.0", url: "https://github.com/vercel/next.js" },
];

function List({ items }: { items: Source[] }) {
  return (
    <ul className="grid gap-2 md:grid-cols-2 2xl:grid-cols-3">
      {items.map((s) => (
        <li key={s.name} className="rounded-xl border border-ink/10 bg-surface-2 px-3 py-2 text-base">
          <a href={s.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-emerald-bright underline underline-offset-2">
            {s.name}
          </a>
          <p className="text-ink/75">{s.what}</p>
          <p className="text-sm text-ink/70">Licence: {s.licence}</p>
          {s.note && <p className="text-sm text-ink/70">{s.note}</p>}
        </li>
      ))}
    </ul>
  );
}

export default function AboutPage() {
  return (
    <>
    <PageHeader title="About Dugsi" back={{ href: "/", label: "Home" }} />
    <main className="page space-y-5 pb-8 pt-4">
      <p className="text-lg font-semibold text-ink/70">
        Free, no ads, no tracking. Everything runs in your browser; only your progress syncs if you sign in.
      </p>

      <section className="card p-4 sm:p-5">
        <h2 className="text-lg font-extrabold text-ink">Honest limits</h2>
        <ul className="mt-2 grid list-disc gap-x-10 gap-y-2 pl-5 text-base text-ink/80 lg:grid-cols-2">
          <li>Speech recognition can misread classical Arabic. A word marked wrong may be the recogniser, not you.</li>
          <li>When the Quran model is ready on your device, it does all the listening and your voice stays on the device. Until it has downloaded the first time — or where it cannot run, or if you switch it off — your browser&apos;s speech service listens instead, and in Chrome that service sends the audio to Google to turn it into text.</li>
          <li>Tajweed remarks are hints from a small model, on a computer for now. {TAJWEED_MEASURED} No remark does not mean no slip. {TAJWEED_EDGES} It does not judge heavy and light letters or where a letter is made in the mouth.</li>
          <li>The dua recordings are streamed from hisnmuslim.com when you press play, so that site sees the request like any website does. The text itself is in the app.</li>
          <li>Always learn tajweed with a qualified teacher. Dugsi is a practice aid.</li>
        </ul>
      </section>

      <section className="card p-4 sm:p-5">
        <h2 className="mb-2 text-lg font-extrabold text-ink">Quran text, translation & audio</h2>
        <List items={DATA} />
      </section>

      <section className="card p-4 sm:p-5">
        <h2 className="mb-2 text-lg font-extrabold text-ink">Dua and adhkar</h2>
        <List items={DUA} />
      </section>

      <section className="card p-4 sm:p-5">
        <h2 className="mb-2 text-lg font-extrabold text-ink">Speech & AI models</h2>
        <List items={MODELS} />
        <p className="mt-2 text-sm text-ink/70">
          The models download on first use (from Hugging Face and jsDelivr, the tajweed model from Dugsi itself) and are cached by your browser. Dugsi itself uploads no audio; the one exception is the browser speech service described above.
        </p>
      </section>

      <section className="card p-4 sm:p-5">
        <h2 className="mb-2 text-lg font-extrabold text-ink">Open-source libraries</h2>
        <List items={LIBS} />
      </section>

      <p className="text-sm font-semibold text-ink/70">
        Dugsi is not affiliated with Tanzil, Tarteel, EveryAyah or any of the projects above.{" "}
        <Link href="/" className="underline underline-offset-2">
          Back to the start
        </Link>{" "}
        · Version {BUILD_VERSION}
      </p>
    </main>
    </>
  );
}
