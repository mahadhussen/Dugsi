import { titleOf } from "@/lib/titles";
import { translationOf } from "@/lib/quran/translations";
import { BUILD_VERSION } from "@/lib/version";
import AboutView, { type Source } from "@/components/AboutView";
import { VOWELS_MEASURED, VOWELS_MEASURED_SV } from "@/lib/listen/vowel-measured";
import { TAJWEED_EDGES, TAJWEED_EDGES_SV, TAJWEED_MEASURED, TAJWEED_MEASURED_SV } from "@/lib/tajweed/measured";

export const metadata = {
  title: titleOf("/about"),
  description: "Det Dugsi bygger på: korantexten, översättningarna, ljudet, ordens tider, talmodellerna och biblioteken med öppen källkod, med deras licenser.",
};

const DATA: Source[] = [
  {
    name: "Tanzil Project",
    what: ["Saheeh Internationals engelska översättning, uttalet (via quran-json) och var varje juz börjar (Quran metadata 1.0). Också korantexten med alla vokaltecken som vokalkontrollen jämför din röst med (Tanzil Quran Text, Simple Plain, Version 1.1). Den texten visas aldrig.", "The Saheeh International English translation, the transliteration (via quran-json), and where each juz begins (Quran metadata 1.0). Also the Quran text with full vowel marks that the vowel checker compares your voice with (Tanzil Quran Text, Simple Plain, Version 1.1); that text is never shown."],
    licence: ["Copyright (C) 2007-2026 Tanzil Project. Creative Commons Attribution 3.0. Texten måste vara oförändrad och länka till tanzil.net", "Copyright (C) 2007-2026 Tanzil Project. Creative Commons Attribution 3.0 — text must stay unmodified and link back to tanzil.net"],
    url: "https://tanzil.net",
    note: ["Dugsi visar texten ordagrant. Inget är ändrat.", "Dugsi shows the text verbatim; nothing is edited."],
  },
  {
    name: "The Noble Qur'an Encyclopedia (quranenc.com)",
    what: ["Korantext i uthmanisk skrift, Hafs ʿan ʿĀṣim (via quran-json).", "Uthmani Quran text, Hafs ʿan ʿĀṣim (via quran-json)."],
    licence: ["Fri att använda om källan anges", "Free to use with attribution"],
    url: "https://quranenc.com",
  },
  {
    name: ["Översättningarna till svenska och somaliska (quranenc.com)", "Swedish and Somali translations (quranenc.com)"],
    what: [`Vad verserna betyder. Svenska: ${translationOf("sv").by}. Soomaali: ${translationOf("so").by}.`, `What the verses mean. Svenska: ${translationOf("sv").by}. Soomaali: ${translationOf("so").by}.`],
    licence: ["Får publiceras igen: oförändrad, med utgivaren, QuranEnc.com och versionen angivna", "Re-publishing allowed: unchanged, with the publisher, QuranEnc.com and the version named"],
    url: "https://quranenc.com/en/home/about",
    note: ["Texten och översättarnas noter visas exakt som de publicerats.", "The text and the translators' notes are shown exactly as published."],
  },
  {
    name: "quran-json by Risan Bagja Pradana",
    what: ["JSON-paketet med texten och uttalet som följer med Dugsi.", "The JSON packaging of the text and transliteration Dugsi ships."],
    licence: "MIT",
    url: "https://github.com/risan/quran-json",
  },
  {
    name: "Saheeh International",
    what: ["Engelsk översättning av Koranens betydelser.", "English translation of the meanings of the Quran."],
    licence: ["© Saheeh International / Abul-Qasim Publishing House. Används oförändrad, icke-kommersiellt och med källan angiven", "© Saheeh International / Abul-Qasim Publishing House — used unmodified, non-commercially, with attribution"],
    url: "https://tanzil.net/trans/",
  },
  {
    name: "EveryAyah.com",
    what: ["Uppläsning vers för vers för alla röster på sidan Lyssna och bakom spelknapparna. Ljudet hämtas från deras servrar när det spelas, och nästa vers laddas i förväg så att läsningen inte bryts. Sparar du en sura för att lyssna utan internet ligger filerna i din egen webbläsares cache, bara på din enhet.", "Verse-by-verse recitation audio for every Sheikh on the Listen page and the play buttons. Streams from their servers at play time, with the next verse loaded ahead so the recitation never breaks. Saving a surah to listen without internet keeps those files in your own browser\u2019s cache, on your device only."],
    licence: ["Öppet arkiv med fritt spridda uppläsningar. Dugsi länkar och din webbläsare sparar tillfälligt, inget kopieras eller läggs upp på nytt", "Public archive of freely distributed recitations; Dugsi links and your browser caches, nothing is copied or re-hosted"],
    url: "https://everyayah.com",
  },
  {
    name: "MP3Quran.net",
    what: ["Inspelningar av hela suror med början och slut för varje vers, från deras dokumenterade öppna API (ayat_timing). När du lyssnar spelas en sura som en enda inspelning, så inget behöver laddas mellan verserna och det blir ingen paus. Att trycka på en vers eller upprepa den är ett hopp i samma inspelning. Också källan för röster som bara har spelats in som hela suror, till exempel Al Zain Mohammad Ahmad. Allt läses in och spelas i din webbläsare.", "Whole-surah recordings with the start and end of every verse, from their documented public API (ayat_timing). Listening plays a surah as one recording, so nothing has to load between verses and there is no pause between them; tapping a verse or repeating one is a jump inside that recording. Also the source for Sheikhs only ever recorded as whole surahs, such as Al Zain Mohammad Ahmad. Everything is read and streamed in your browser."],
    licence: ["Gratis öppet arkiv med fritt spridda uppläsningar. Dugsi länkar, inget kopieras eller läggs upp på nytt", "Free public archive of freely distributed recitations; Dugsi links, nothing is copied or re-hosted"],
    url: "https://mp3quran.net",
  },
  {
    name: "Wikipedia / Wikimedia Commons",
    what: ["Bilderna i listan med röster är miniatyrerna från artikeln om varje uppläsare på engelska Wikipedia. De hämtas i din webbläsare när listan öppnas.", "Reciter portraits in the reciter library are the thumbnails of each Sheikh's English Wikipedia article, fetched in your browser when the list opens."],
    licence: ["Varje bild har sin egen fria licens (CC BY-SA eller public domain). Bilden länkar till artikeln, där filens upphovsperson och licens anges", "Each image carries its own free licence (CC BY-SA or public domain); the portrait links to the article, where the file's author and licence are listed"],
    url: "https://commons.wikimedia.org",
  },
  {
    name: ["King Fahd Glorious Qur'an Printing Complex: typsnittet HAFS Uthmanic Script", "King Fahd Glorious Qur'an Printing Complex — HAFS Uthmanic Script typeface"],
    what: ["Korantypsnittet, så att varje bokstav och tecken ser ut exakt som i den tryckta mushafen från Madinah. Följer med oförändrat.", "The Quran typeface, so every letter and mark reads exactly as in the printed Madinah mushaf. Shipped unmodified."],
    licence: ["Fri att använda, kopiera och sprida. Får inte säljas eller ändras (tryckeriets slutanvändarlicens)", "Free to use, copy and distribute; may not be sold or modified (the Complex's end-user licence)"],
    url: "https://fonts.qurancomplex.gov.sa/",
  },
  {
    name: ["King Fahd Glorious Qur'an Printing Complex: sidornas uppställning i mushafen från Madinah", "King Fahd Glorious Qur'an Printing Complex — Madinah mushaf page layout"],
    what: ["Vilket ord som står på vilken av de 15 raderna på var och en av de 604 tryckta sidorna, hämtat från tryckeriets eget satta dokument av Hafsmushafen. Själva orden är Dugsis kontrollerade text.", "Which word sits on which of the 15 lines of each of the 604 printed pages, taken from the Complex's own typeset document of the Hafs mushaf. The words themselves are Dugsi's verified text."],
    licence: ["Fri att använda om källan anges", "Free to use with attribution"],
    url: "https://qurancomplex.gov.sa/",
  },
  {
    name: "quran-align by Collin Fair",
    what: ["Tider för varje ord i inspelningarna från EveryAyah (Alafasy, Al-Husary Muallim, Ash-Shuraim, Al-Minshawi). Gör att orden markeras medan du lyssnar och att du kan höra rösten säga just ett ord.", "Word-level timestamps inside the EveryAyah recordings (Alafasy, Al-Husary Muallim, Ash-Shuraim, Al-Minshawi) — powers word highlighting while listening and 'hear the qari say just this word'."],
    licence: "Creative Commons Attribution 4.0",
    url: "https://github.com/cpfair/quran-align",
  },
  {
    name: "quran-tajweed by Collin Fair",
    what: ["Var varje tajwidregel gäller, uträknat på Tanzils uthmaniska text: färgerna på sidan kommer från den tabellen. Ändrat för Dugsi: platserna är flyttade till Dugsis egna ord, några madd är rättade (yā Ādam och hāʾulāʾ till munfaṣil, tabūʾa och latanūʾu till muttaṣil, två muttaṣil tillagda) och några sol-, mån- och Allah-lām är rättade.", "Where each tajweed rule falls, computed on the Tanzil Uthmani text: the colours on the page come from this table. Changed for Dugsi: the positions are moved onto Dugsi's own words, some madds are corrected (yā Ādam and hāʾulāʾ to munfaṣil, tabūʾa and latanūʾu to muttaṣil, two muttaṣil added), and a few sun, moon and Allah lāms are corrected."],
    licence: ["Creative Commons Attribution 4.0, ändrad", "Creative Commons Attribution 4.0 — changed"],
    url: "https://github.com/cpfair/quran-tajweed",
  },
];

const DUA: Source[] = [
  {
    name: "Hisn al-Muslim, Fortress of the Muslim (Saʿid ibn ʿAli ibn Wahf al-Qahtani)",
    what: ["Alla 267 duor i 132 kapitel: arabiska, uttal, engelska och inspelningarna, från hisnmuslim.com.", "All 267 duas in 132 chapters: Arabic, transliteration, English and the recordings, from hisnmuslim.com."],
    licence: ["Ingen licens anges på sidan. Delas där för alla muslimer att använda. Dugsi anger källan och spelar inspelningarna därifrån.", "No licence is stated on the site. Shared there for every Muslim to use; Dugsi names the source and streams the recordings from it."],
    url: "https://www.hisnmuslim.com",
    note: ["Dugsi har rättat fel i källtexten: ord som saknades i uttalet, fel vokaltecken och fel ord i engelskan. Varje rättelse finns listad i koden. Verser ur Koranen kommer från samma text som mushafen.", "Dugsi corrected slips in the source text: missing words in the transliteration, wrong vowel signs, wrong words in the English. Every correction is listed in the code. Verses of the Quran come from the same text as the mushaf."],
  },
];

const MODELS: Source[] = [
  {
    name: "Whisper (OpenAI)",
    what: ["Familjen av modeller för taligenkänning bakom den noggranna kontrollen på din enhet.", "The speech recognition model family behind the precise on-device check."],
    licence: "MIT",
    url: "https://github.com/openai/whisper",
  },
  {
    name: "whisper-tiny-ar-quran (Tarteel AI)",
    what: ["Whisper tiny, finjusterad på koranläsning (7 % ordfel på läsning). Det är den som lyssnar när du läser, på din enhet: din röst delas vid dina pauser och modellen hör varje del. Används oförändrad via ONNX-exporten Sharjeelbaig/whisper-tiny-ar-quran-onnx, låst till en revision (cd93bde).", "Whisper tiny fine-tuned on Quranic recitation (7 % word error rate on recitation). It is what listens while you recite, on your device: your voice is cut at your pauses and each piece is heard by this model. Used unmodified through the community ONNX export Sharjeelbaig/whisper-tiny-ar-quran-onnx, pinned to one revision (cd93bde)."],
    licence: "Apache-2.0",
    url: "https://huggingface.co/tarteel-ai/whisper-tiny-ar-quran",
  },
  {
    name: "wav2vec2-large-xlsr-53-arabic-quran (rabah2026)",
    what: [`En andra Koranmodell som kontrollerar de korta vokalerna (fatha, kasra, damma) på en dator, på din enhet. Den har ingen språkmodell som rättar det den hör mot texten, men den har bara tränats på rätt läsning och kan därför ändå luta åt rätt vokal. ${VOWELS_MEASURED_SV} Används oförändrad via 4-bitars ONNX-exporten mostafanewir70/quran-recitation-ctc-onnx, låst till en revision (f90650a).`, `A second Quran model that checks the short vowels (fatha, kasra, damma) on a computer, on your device. It has no language model that corrects what it hears toward the text, but it was trained on correct recitation only, so it can still lean toward the right vowel. ${VOWELS_MEASURED} Used unmodified through the community 4-bit ONNX export mostafanewir70/quran-recitation-ctc-onnx, pinned to one revision (f90650a).`],
    licence: ["Apache-2.0 i den revision som används. Upphovspersonen har ändrat senare versioner till CC BY-NC 4.0 (2026-12-10)", "Apache-2.0 at the revision used; the author changed later versions to CC BY-NC 4.0 (2026-12-10)"],
    url: "https://huggingface.co/rabah2026/wav2vec2-large-xlsr-53-arabic-quran-v_final",
  },
  {
    name: "tajweed-v2 (Hisnlabs)",
    what: ["Skriver ner hur varje ljud bildades och hur länge det hölls, på din enhet. Om en tajwidregel följdes avgörs sedan med vanlig räkning, inte av modellen. Ändrad för Dugsi: matrisvikterna sparas i 8 bitar så att den kan köras i en webbläsare. Dugsi delar ut filen självt.", "Writes down how each sound was made and how long it was held, on your device; whether a tajweed rule was kept is then decided by plain arithmetic, not by the model. Changed for Dugsi: its matrix weights are stored in 8 bits so that it can run in a browser. Dugsi serves the file itself."],
    licence: "Apache-2.0",
    url: "https://huggingface.co/Hisnlabs/tajweed-v2",
  },
];

const LIBS: Source[] = [
  { name: "quran-transcript (obadx)", what: ["Har skrivit ut hur varje ord i Koranen låter i Hafs. Tajwidkontrollen jämför din röst med det.", "Wrote out how every word of the Quran sounds in Hafs, which the tajweed check compares your voice with."], licence: "MIT", url: "https://github.com/obadx/quran-transcript" },
  { name: "Transformers.js (Hugging Face)", what: ["Kör Koranmodellerna i webbläsaren, i bakgrunden.", "Runs the Quran models in the browser, in background workers."], licence: "Apache-2.0", url: "https://github.com/huggingface/transformers.js" },
  { name: "ONNX Runtime Web (Microsoft)", what: ["Kör modellen (på grafikkretsen där webbläsaren tillåter det).", "Runs the model (on the graphics chip where the browser allows it)."], licence: "MIT", url: "https://github.com/microsoft/onnxruntime" },
  { name: "adhan-js (Batoul Apps)", what: ["Räknar ut bönetiderna.", "Prayer time calculation."], licence: "MIT", url: "https://github.com/batoulapps/adhan-js" },
  { name: ["Typsnittet Amiri (Khaled Hosny)", "Amiri typeface (Khaled Hosny)"], what: ["Arabiskan i appen, basmalan som tecken och reserv medan mushaftypsnittet laddas.", "Arabic in the interface, the basmala glyph, and the fallback while the mushaf typeface loads."], licence: "SIL Open Font License 1.1", url: "https://github.com/aliftype/amiri" },
  { name: "Next.js, React, Tailwind CSS, Supabase JS", what: ["Appens ramverk och gränssnitt.", "The app framework and UI."], licence: "MIT / Apache-2.0", url: "https://github.com/vercel/next.js" },
];

export default function AboutPage() {
  return (
    <AboutView
      data={DATA}
      dua={DUA}
      models={MODELS}
      libs={LIBS}
      tajweedMeasured={[TAJWEED_MEASURED_SV, <>{TAJWEED_MEASURED}</>]}
      tajweedEdges={[TAJWEED_EDGES_SV, <>{TAJWEED_EDGES}</>]}
      version={BUILD_VERSION}
    />
  );
}
