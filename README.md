# Dugsi — Quran Recitation & Tajweed Trainer

Recite the Quran aloud and get **instant, word-by-word feedback** on your
accuracy and tajweed. A free, open alternative to paid recitation apps — built
to be honest about what it can and can't yet verify.

**Surahs:** Al-Fatiha (1, with full per-word tajweed) and Al-Baqarah (2, 286
verses, practised in short sections). Pick a surah and, for long ones, a
verse range to recite. More surahs slot in via the same verified-data pipeline.

---

**Free for everyone. No API key, no server, no cost, no tracking.** All the
word-checking is plain JavaScript that runs client-side, so the app is a static
site anyone can host for free. Listening is done by Tarteel's open Quran model,
on the device, so the voice stays there. Until the model has downloaded the
first time (or where it cannot run, or when switched off), the browser's own
speech service stands in — in Chrome that sends the audio to Google, and the
app says so on screen.

## What it does today

1. **Recitation accuracy.** You recite into the mic; your voice is cut at your
   pauses and heard by Tarteel's Quran model on the device (see 17), and each
   word is laid against the verified Uthmani text by a deterministic follower.
   Every word is marked **correct / nearly / wrong / skipped**, or grey with a dashed
   line, **not heard**, when there was voice the model could not make out.
1b. **Every dua in Hisn al-Muslim, with sound.** 267 items in Arabic with
   transliteration, English and a recording. The app works out from the prayer
   times which ones belong to this moment (morning adhkar, after Dhuhr, before
   sleep), and you can filter by time, topic, length or Quran, search in English,
   Swedish, Arabic or transliteration, play one or the whole list, count and save.
1c. **Find anything in the Quran.** Type a surah, `67:5`, `page 440`, `juz 30`, or
   words in Arabic, transliteration, English, Swedish or Somali. Tap a verse for
   what it means, to hear it, practise it, copy it or share it as a picture. On a
   wide screen the mushaf lies open as two pages, and Home takes you back to where
   you stopped.
2. **One engine, chosen for you.** The Quran model when it can run here;
   otherwise the browser's speech service, said plainly on screen.
3. **Tajweed heard, not guessed.** On a computer a small model (26 MB, on your
   device) writes down how your words sounded: how long each madd was held,
   whether a noon was hidden, whether a qalqalah letter bounced. Plain
   arithmetic (`lib/tajweed/judge.ts`) compares that with how the verse should
   sound and speaks up only when a slip explains the sound clearly better. The
   remarks stand beside the score and never change it.
4. **Tajweed guide.** Three colours show how a word is read (red: hold it, green:
   through the nose, blue: bounce), or one for every rule if you prefer: four
   kinds of long madd, ikhfāʾ, iqlāb, idghām, ghunnah, qalqalah, sun/moon
   letters, lām of Allah, … Press a verse for the rule of each word. The positions come
   from a table (cpfair/quran-tajweed, changed), not from guessing at the letters.
5. **Listen to the whole Quran, in your Sheikh's voice.** A reciter library
   of 40+ qaris, all Hafs ʿan ʿĀṣim, from Alafasy, Al-Husary, Abdul Basit and
   Al-Minshawi (murattal, mujawwad and teaching recordings) to the imams of the
   two Holy Mosques, with search, style and country filters, favourites,
   recently used, a quality badge from the recording bitrate, a "word
   highlighting" badge, and portraits from Wikipedia where available. Pick one
   and press play: Dugsi recites the surah verse by verse and flows straight
   into the next one, so you can listen to the entire Quran hands-free. It hooks
   into the phone's Media Session, so the lock-screen and headphone controls
   (play / pause / skip) work too — handy while driving or with the screen off.
   Audio streams from the public everyayah.com archive at play time, with the
   next verse always loaded ahead so nothing breaks between verses or between
   surahs, and a surah can be saved to the device to play with no network at
   all. Your chosen Sheikh is remembered on the device and used everywhere
   audio plays. A few beloved qaris — Sudan's Sheikh Al Zain Mohammad Ahmad
   among them — were never published ayah by ayah; their recordings exist only
   as one file per surah, so those come from mp3quran.net instead, with the
   download server looked up in their public catalogue on your device rather
   than hardcoded here. Such a Sheikh recites a surah at a time: no word
   highlighting, and a single tapped verse is read in the default voice.
6. **Prayer times for Göteborg + adhan.** A dedicated page shows today's times
   (Fajr, Shuruq, Dhuhr, Asr, Maghrib, Isha) with the next prayer and a live
   countdown, computed **on-device** with the Muslim World League method and the
   "one-seventh of the night" high-latitude rule — the same method as
   [salatgbg.se](https://salatgbg.se), so it stays accurate through Sweden's
   bright summer nights, offline and server-free. A built-in adhan player lets
   you choose a call-to-prayer recording and listen whenever you like.

7. **Vowels too.** A word with the right letters but a wrong fatha, damma or
   kasra is marked gold ("wrong vowel: you said مَالِكُ (damma, the text has
   kasra)"). On a computer a second Quran model weighs the short vowels
   against the sound (`lib/follow/vowel-judge.ts`); on a phone the vowels the
   listening model wrote are compared (`lib/follow/harakat.ts`). The result
   says which of the two was used, and on what (graphics chip or processor).
8. **Live following.** While you recite, the green flows along the words you
   are saying; once a piece is judged, words said right stay green, words
   said as another turn gold and skipped words grey; added
   words are counted in a running tally. It is deliberately conservative (a
   word is only flagged once a later word clearly matched), a re-read word turns
   green again, and the full alignment at the end has the final say. Can be
   switched off under *Goals & reminders → Reciting* for positive-only marking.
8. **Memorisation (Hifz) tools.** Three hiding levels; hidden words reveal as
   you recite them correctly. Stuck? **Peek next word** or **Peek verse** (peeks
   are counted per attempt, so the summary stays honest), or tap any hidden
   word. Transliteration and translation hide with the words so nothing gives
   them away. Long surahs can be practised a **verse range** at a time, with
   ◀ ▶ to step to the next range.
9. **Mistake history.** Every word you slip on is saved, with what you said
   instead. Per surah (with *You* vs *Correct* playback) and across all surahs
   on the progress page, most frequent first, each with a one-tap **Practise**
   that opens exactly that verse.
10. **Your recordings.** Every recitation is recorded on the device. The
    *Recordings* tab lists them per surah with playback at 0.75× / 1× / 1.25×,
    download and delete. Audio never leaves the device.
11. **Analytics dashboard** (`/progress`). Current and best streak, minutes
    recited (today / week / all time), verses covered, score trend, minutes per
    day against your goal, a 16-week activity calendar, all-time word totals,
    and per-surah mastery with verses mastered.
12. **Goals.** Minutes per day, recitations per day, verses per week and verses
    memorised per month, each with a progress bar. Editable with +/−.
13. **Study reminders.** A daily reminder at your time (and chosen weekdays):
    a system notification while Dugsi is open or installed to the home screen,
    plus an **.ics calendar file** with a repeating alarm for when it is not — a
    static site has no push server, and we say so instead of pretending.
14. **Bookmarks.** Mark any verse while reading; the list on the progress page
    jumps straight back to it.
15. **Local-first, cloud-synced.** All of the above works signed out, stored in
    this browser. Sign in and history, goals, settings and bookmarks sync to
    the account and merge across devices (each session carries a client id so
    nothing is counted twice). Recordings stay on the device by design.
16. **Installable.** A web manifest and a tiny service worker let Dugsi be
    added to the home screen like an app.
17. **Tarteel-style live following, on the device.** While you recite, your
    voice is cut at your pauses and each piece is heard by Tarteel's open
    **whisper-tiny-ar-quran** (Apache-2.0) in a background worker — on the
    graphics chip where the browser allows it — and laid against the text by a
    deterministic follower (`lib/follow`). Words turn green, gold or grey a
    second or two after each pause, and when a verse was not caught and you
    carry on, the follower finds you in the next one. A stretch where there was
    voice but the model heard nothing is shown grey with a dashed line and **never counted as
    skipped**; only a verse nobody said is. The verdict is ready the moment the
    last piece is decoded. Without the model (switched off, or it cannot run)
    the browser's speech service listens instead, as before.
18. **Hesitation detection + auto-stop.** The same pause detector notes a pause
    longer than 2.5 s mid-recitation with the word you were stuck before, and
    can stop the recording after 6 s of silence.
19. **Word-by-word qari timings.** Word-level timestamps from quran-align
    (CC BY 4.0) for Alafasy, Al-Husary (Muallim), Ash-Shuraim and Al-Minshawi:
    words light up as the Sheikh recites them on the Listen page (with 0.75× /
    1× / 1.25× speed), and in the mistake review **Correct** plays *just that
    word* in the qari's voice next to **You**.
20. **The real mushaf pages.** The Quran is shown as the 604 pages of the
    printed Madinah mushaf, 15 lines each, every word on the line the King Fahd
    Complex printed it on (layout generated from the Complex's own typeset
    document by `scripts/build-mushaf-layout.py`), set in the Complex's own
    HAFS Uthmanic typeface so every mark reads as in print. Eight-lobed
    rosette verse markers (tap one to hear the verse), the surah banner and
    the basmala sit where the mushaf prints them; the page number follows in
    the header and `/quran?page=N` opens any page.
21. **The sky and the book.** The home page and the prayer times are the sky as
    it is right now, worked out from today's prayer times: the way there leads to
    the next prayer, on to reading, and to the duas of the moment. The Quran is a
    book: one printed page (two on a wide screen), its meaning beside or under
    it, and a bar with four buttons: turn, listen, recite, turn. Everything is in
    Swedish, with English one tap away. Recitation colours the letters
    themselves: green said right, a softer green nearly, gold wrong, grey
    skipped. Words hidden for learning by heart become empty lines. Voice, speed,
    repeat, text size, meaning and tajweed colours are in one sheet, and every
    setting is on `/settings`.
22. **Listening without pauses.** For 33 Sheikhs a surah plays as ONE
    recording (mp3quran.net, with the start of every verse from their documented
    API): nothing loads between verses, so there is no pause between them on any
    phone; the verse being recited lights up, ⏮ ⏭ step verse by verse, and
    repeat cycles this verse / this surah. The next surah is loaded in the last
    25 s of the current one. Other Sheikhs play verse by verse, with the next
    verse fetched into memory ahead (iPhone does not load audio ahead itself).
    The play button never turns into a spinner. Tap a verse marker: while
    listening the Sheikh carries on from there; while reciting he reads just
    that verse, in his own voice. *Save this surah to listen without internet*
    keeps the recording in the browser's own cache.
23. **Sources & licences page** (`/about`) crediting every text, audio, model
    and library source; `THIRD_PARTY.md` has the full review.

Four places, always in sight: **Hem** (`/`), **Koranen** (`/surahs`, which opens
`/quran`), **Dua** (`/dua`) and **Bön** (`/prayer`). Settings (`/settings`),
progress (`/progress`) and sources (`/about`) are behind the gear on the home page.

Deep links open the reader at a place: `/quran/?surah=2&verse=255` opens the page
of a verse and marks it, `/quran/?page=440` a page, and
`/quran/?surah=2&from=1&to=5&mode=recite` practises a range.

### Quran text integrity

The Al-Fatiha text is verified two ways in CI (`test/quran-integrity.test.ts`):
a word-by-word comparison against an independent canonical reference, and a
pinned SHA-256 checksum of the exact diacritic text. The religious text cannot
change silently — any edit fails the build until the checksum is reviewed and
updated.

### Honest limits

- The Quran model is about 93 % word-accurate on recitation, so it can still
  slip — a word marked wrong may be the recogniser, not the reciter (tap
  "You" to hear yourself).
- Short vowels (fatha, kasra, damma) are judged too, on a computer by a second
  model that checks them against the sound. Measured in December 2026 by
  running the app's engine on recordings, outside the browser: on 6 reciters
  the vowel model was not trained on (163 minutes, 5 881 words) it called 2
  right words a wrong vowel. Of 56 deliberate vowel mistakes read by a
  synthetic voice it showed 41 (34 the way a phone does it). In 405 clips from
  a public set of recitation mistakes, ones in which a listener had marked no
  mistake, it called 11 of 2 430 words a wrong vowel (42 the way a phone does
  it), and on 159 students' recordings of one verse 3 of 1 159; nobody has
  listened again to hear which of these were slips. It has not been measured
  on children, or on a person reciting to the app in a room. Three of the six
  reciters may have helped its author choose which version of the model to
  keep; the other three played no part (per reciter:
  `lib/listen/vowel-measured.ts`). It was trained on correct recitation only,
  so it can lean toward the right vowel, and earlier numbers here ("no false
  alarm on 14 masters") were from reciters it was trained on, so they said
  little.
- On a phone, for now, the vowels come from what the listening model wrote.
  The same goes for a piece on a computer when the vowel model never got to a
  piece in time (it waits up to a minute after you stop) or failed on it; the
  result says how many words were checked which way. While the
  browser's own speech service listens, the vowels are not checked, only the
  words.
- The ending of a word you pause on, or of a verse, is never judged (waqf), nor
  a vowel before a long vowel, nor any vowel in a word the listening model
  could not make out.
- Tajweed: Measured in December 2026 by running the app's engine on
  recordings, outside the browser. It misses most slips: on 159 students'
  recordings of one verse, marked by an expert, it caught 12 of 39 rushed
  munfaṣil madds, 15 of 58 missing qalqalahs, 12 of 94 clear noons where
  ikhfāʾ belongs and 4 of 11 short natural madds, with 1 remark on something
  that was right. On 7 reciters it is not known to have been trained on (271
  minutes) it remarked on 13 of 5 632 places, and on 7 of 150 munfaṣil madds,
  all in one reciter's voice. On 55 recordings from a public set of recitation
  mistakes, in clips a listener had marked no mistake in, it remarked on 4 of
  563 places and on 1 of 15 munfaṣil madds; 11 of the 55 got no verdict at
  all. Muttaṣil, lāzim, shaddah and idghām have not been measured on real
  slips. It would rather stay silent than be wrong. The first and last word of
  a verse are mostly judged only when you pause for about a second between
  verses. It never says a madd was too long, does not judge the madd at a stop
  (2, 4 and 6 are all right), nor heavy and light letters, nor makharij.
  Ghunnah, iqlāb and ikhfāʾ shafawī are judged but not shown until a teacher
  has listened to the places it flags. Madd munfaṣil is only judged for who
  chose 4 to 5 counts in Options.
- On a phone the tajweed model is off until it has been tried on real phones
  (open the page once with `?tajweed=on` to try it).
- The model downloads once (about 67 MB; the vowel model on a computer about
  241 MB more, the tajweed model 26 MB) and is slower on older phones without a usable graphics chip;
  the browser's speech service stands in where it cannot run.
- **Always learn tajweed with a qualified teacher.** This is a practice aid.

---

## Architecture

```
app/
  page.tsx                 Home: the sky, the next prayer, reading, the duas of now
  surahs/page.tsx          The contents of the book, and the search
  quran/page.tsx           The book: read, listen, recite
  dua/page.tsx             Hisn al-Muslim by moment and topic
  prayer/page.tsx          Prayer times (Göteborg) + adhan
  progress/page.tsx        Mistakes, recordings, goals
  settings/page.tsx        Every setting
components/
  Himmel.tsx               The sky of the moment, behind Home and the prayer times
  Home.tsx, PrayerView.tsx What stands on it
  BottomNav.tsx            The four places: tabs on a phone, in the bar on a computer
  PageHeader.tsx, Sheet.tsx, Icon.tsx
  QuranReader.tsx          Which surah, which verse, listening or reciting
  BookView.tsx             The open book: pages, turning, meaning, the bar
  MushafPage.tsx           One printed page, line for line (MushafOrnaments.tsx)
  WordSpan.tsx             One word and its marks
  ListenPlayer.tsx         Listening, and its options
  Reciter.tsx              On-device recognition + live marking + the result
  OptionsSheet.tsx         The sheet of the reader; SettingsParts.tsx is shared with /settings
  SurahPicker.tsx          Find: surah, verse, page, juz, words, saved (SurahIndex.tsx is the page)
  VerseSheet.tsx           One verse: meaning, listen, repeat, practise, copy, share
  dua/                     The duas and their player
  ProgressDashboard.tsx    The /progress page (GoalsPanel, MistakesPanel, RecordingsPanel, charts/ …)
  ReciterPicker.tsx        Choose which Sheikh (qari) to listen to
  AdhanPlayer.tsx          Choose and play a call-to-prayer recording
lib/
  i18n.ts                  Swedish and English, side by side where the words are used
  sky.ts                   The colours of the sky from the prayer times
  quran/book.ts            Which pages lie open, and where a turn arrives
  listen/segmenter.ts      Cuts the recitation at the reciter's pauses (also hesitations, auto-stop)
  listen/recite-engine.ts  Mic → pieces → Tarteel's Quran model (worker) → follower
  listen/surah-timing.ts   Whole-surah recordings + verse timings (mp3quran ayat_timing)
  follow/                  The deterministic follower and verdict (tested on real model output)
  memory/weak-spots.ts     How each word goes wrong, put right since, due for review
  quran/timings.ts         Word-level qari timings loader (quran-align data)
  quran/timings/<qari>/    Vendored per-surah timing JSON (CC BY 4.0)
  history.ts               Local-first session history + cloud merge/sync
  settings.ts              Goals, reminder and reciting settings (synced)
  bookmarks.ts             Verse bookmarks (synced, with tombstones)
  reminders.ts             Reminder timer, notifications, .ics export
  live.ts                  Live tracking + mistake detection + sticky merge
  recordings.ts            On-device recordings (IndexedDB), bounded
  audio-quran.ts           Reciter catalogue + per-ayah audio URLs (everyayah.com)
  mp3quran.ts              Whole-surah recitations: server lookup, cached on the device
  listen-engine.ts         Gapless recitation: two players, the next verse always ready
  audio-cache.ts           Saving a surah to the device, and playing it from there
  reciter-store.ts         Shared, persisted "current Sheikh" choice
  prayer-times.ts          On-device prayer times (adhan lib, MWL + 1/7-night)
  adhan-audio.ts           Adhan recording catalogue
  quran/fatiha.ts          Verified text + transliteration of Al-Fatiha
  quran/rules/<surah>.json Tajweed rules per word (from cpfair, CC BY 4.0, changed)
  arabic.ts                Normalisation, tokenisation, similarity
  align.ts                 Needleman–Wunsch word alignment (heard vs expected)
  analyze.ts               Orchestrates alignment + scoring (client-side)
  speech/recognizer.ts     Web Speech API wrapper (Fast engine)
  tajweed/table.ts         Reads the rule table onto the words
  tajweed/rules.ts         Rule colours + descriptions (colours in app/globals.css)
  tajweed/sound-text.ts    How the words should sound, in the tajweed model's signs
  tajweed/judge.ts         The tajweed judge: likelihood ratios and lengths, no model
  tajweed/limits.ts        When a rule counts as broken
```

Recognition + analysis both run in the browser, so the deployed app needs no
backend and no secrets. `transformers.js` is loaded from a CDN at runtime only
when High-accuracy mode is chosen, so it never bloats the bundle.

---

## Run it locally

```bash
npm install
npm run dev      # http://localhost:3000  (no API key needed)
```

Then open the app in **Chrome**, choose **Koranen**, Al-Fatihah, **Läs själv**
and **Börja läsa**, recite, and tap **Klar**. A microphone is the only requirement.

### Tests

```bash
npm test
```

Covers Arabic normalisation, word alignment (perfect / skipped / wrong word),
live mistake detection, history merging, stats aggregation, reminder scheduling
and the .ics file, end-to-end scoring, and Quran text integrity (canonical
match + checksum).

```bash
npm run build && python3 scripts/browser/book.py
```

opens the built app in Chrome and holds all 604 pages against the data, word by
word: the right line, the right order, inside the frame. It also turns pages,
listens, opens a verse and recites, and breaks the sound off to see it go on.

### Database (accounts)

`supabase/schema.sql` is idempotent — re-run it in the Supabase SQL editor
after pulling. It adds the richer session columns (`client_id`, `seconds`,
`verses`, `from_verse`, `to_verse`, `extra`, `peeks`, `hifz`), the
`user_settings` table and the `bookmarks` table. Until it is run the app falls
back to the old shape automatically (nothing breaks, sessions just carry less
detail in the cloud).

---

## Roadmap

- Tajweed on phones, and ghunnah shown, once each has been tried for real.
- Listen-then-recite drill loops per verse (play the qari, recite, auto-check,
  advance on three clean passes).
- Real push reminders if the project ever gets a (free) backend worker.
