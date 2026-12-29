# Dugsi — arkitektur

Låst 2026-10-25 för bygget "ny Tarteel-läsning, glappfri lyssning, djupare sparande".
Gäller före äldre beskrivningar i README där de säger emot. Koden och kommentarerna
är på engelska, planeringsdokumenten på svenska.

## Grundlagar

1. **Fel dom är värre än ingen dom.** Dugsi säger aldrig att någon läst fel när
   systemet inte är säkert. Osäkert blir "kunde inte höra", aldrig rött.
2. **En deterministisk kärna äger varje dom.** Vilka ord som är rätt, fel,
   överhoppade eller ohörda bestäms av rena, testade funktioner i `lib/follow/`.
   Taligenkänningen levererar bara text; den dömer aldrig själv.
3. **En sanningskälla per sak.** Korantexten (`lib/quran/data`, låst med SHA-256),
   spårarens tillstånd (en reducer), historiken (en logg), uppspelningens läge
   (en motor). Vyer härleds, aldrig parallella kopior.
4. **Allt på enheten.** Inget eget backend. Ljudet lämnar inte enheten i
   Quran-modellens väg. Webbläsarens taltjänst (som i Chrome går via Google) är
   bara en ledtråd för markören, och används som domare endast när modellen inte
   kan köras, med samma konfidensgrind som förut.

## Recitera (Tarteel-läsningen)

```
mikrofon ─► AudioWorklet (16 kHz mono) ─► Segmenter (pauser, max 15 s)
                │                              │ stängt segment / öppet segment
                │                              ▼
                │                     ASR-worker: Tarteel whisper-tiny-ar-quran
                │                     (WebGPU-kodare om möjligt, annars WASM)
                │                              │ text + ordtider
                ▼                              ▼
          MediaRecorder              Follower (ren reducer, lib/follow)
          ("hör dig själv")      ◄── ledtrådar från webbläsarens taltjänst
                                               │ placerad bit (ljud + textord)
                                               ▼
                               Vokal-worker (dator): CTC-modell, logits per 20 ms
                                               │
                                               ▼
                               vowel-judge: vokalmarginaler ─► VowelBook i follower
                                               │
                                               ▼
                               Dom med konfidensgrind ─► historik (alla, även utloggad)
```

- `lib/follow/phonetic.ts` — normalisering och viktad likhet (långa vokaler,
  ljudlika bokstäver billiga), sammanslagning och delning av ord.
- `lib/follow/align.ts` — semi-global justering av ett segment mot ett fönster av
  texten, och omsynk via bigram-index när fönstret inte räcker (missad aya,
  hopp, upprepning).
- `lib/follow/follower.ts` — reducern. Varje segment (slutgiltigt eller
  preliminärt) är en händelse. Ordets status är det bästa av alla försök
  (rätt > nästan > fel > överhoppad). Mellanrum som modellen inte kan förklara
  blir `unclear`, inte `missing`. Inledning (isti'adha, basmala) och avslutning
  ("sadaqa Allahu l-azim") tolereras.
- `lib/follow/harakat.ts` — vokalerna där vokalmodellen inte körs (telefon):
  lyssningsmodellen skriver de korta vokaler den hör, och ett ord med rätt
  bokstäver men fel fatha/damma/kasra döms fel ("wrong vowel"). Aldrig shadda,
  sukun, ordslut före paus eller vokal före lång vokal.
- `lib/follow/ctc.ts` — ren CTC-aritmetik: sannolikheten för en text givet
  ramarna (samma tal som PyTorchs ctc_loss), samma tal med en bokstav utbytt ur
  en sparad tabell (`ctcLattice`, domen körs på huvudtråden), bästa vägen
  (Viterbi), girig avläsning.
- `lib/follow/vowel-judge.ts` — vokaldomaren (dator): för varje kort vokal,
  hur mycket bättre ljudet passar ordet med en annan vokal (marginal > 5 = fel
  vokal). Döms i det hördas sammanhang: målet är de hörda orden, där varje hört
  ord som är ett textord skrivs som texten har det, så ett ord som inte sades
  eller extra tal (isti'adha, upprepning) inte kan få en vokal att se fel ut.
  Samma undantag som harakat.ts. Facit: `test/vowel-judge.test.ts` mot Python.
- `lib/quran/ctc/*.json` + `lib/quran/ctc-text.ts` — varje Uthmani-ord i
  vokalmodellens stavning (enkel skrift med alla vokaltecken), parat ord för ord
  av `scripts/build-ctc-text.ts`; يَٰقَوۡمِ = يَا قَوْمِ hålls ihop.
- `lib/listen/vowel-pass.ts` + `lib/listen/vowels.ts` + `public/vowel-worker.js`
  — motorn skickar varje placerad bit till vokalmodellen när lyssningsmodellen
  är ledig; svaret läggs per bit i `FollowState.vowels`. Boken skiljer på tre
  lägen: dömd (vilka ord som vägdes, vilka som sades fel), väntar, och aldrig
  dömd (60 s-taket vid stopp, misslyckad körning, krasch, för långsam dator).
  En dömd bit avgörs bara av vokalmodellen. Om en bit som väntar sägs inget om
  vokalerna. En aldrig dömd bit faller tillbaka till vokalerna som
  lyssningsmodellen skrev, som på telefon. Domen räknar orden efter hur
  vokalerna kontrollerades (`Verdict.vowels`: mot ljudet, bara mot det skrivna,
  inte alls), och `lib/listen/vowel-note.ts` säger det på skärmen med enheten
  (WebGPU eller WebAssembly). Prövat i `test/recite-engine.test.ts` med
  låtsasmikrofon och skriptade workers.
- `lib/follow/lexicon.ts` — är det hörda ett ord ur Koranen alls? Stavningsnyckeln
  för varje ord i Uthmani och modern stavning (`lexicon-data.json`, byggd av
  `scripts/build-lexicon.ts`, kontrollerad mot texten i test). "Fel ord" kräver
  ett annat Koranord; bokstäver som inte är något ord är "kunde inte höra".
- `lib/follow/verdict.ts` — slutdomen. "Överhoppat" kräver att inget tyder på
  ohörd röst: ingen lucka i ordtiderna, ingen bit som håller mer röst än dess
  ord tar i läsarens egen takt, inget kort ord intill ett otydligt hört ord.: poäng, sammanfattning, konfidensgrind,
  fellista med typ (fel ord, överhoppat, förväxlad aya, upprepat och rättat,
  tvekan). Ger samma `RecitationFeedback` som resultatpanelen redan visar.
- `lib/listen/segmenter.ts` — ren tal/paus-detektor över 16 kHz-ramar med
  adaptiv brusnivå. Ger också tvekan (paus > 2,5 s mitt i) och auto-stopp,
  så Silero VAD och dess andra ONNX-runtime tas bort.
- `public/asr-worker.js` — laddar transformers.js 3.3.3 och modellen från CDN
  (fast revision), avkodar ett segment i taget. Ett segment är högst 15 s och en
  ihopslagen omavkodning högst 18 s; långa bitar (Al-Fatiha som en 46 s bit) är
  där modellen tappar hela ayat (uppmätt).
- `lib/listen/recite-engine.ts` — tjänstelagret som kopplar ihop mikrofon,
  segmenter, worker, ledtrådar och follower, med explicita tillstånd
  (idle → starting → listening → finishing → done).

Modell: `tarteel-ai/whisper-tiny-ar-quran` (Apache-2.0, 7 % WER) via
ONNX-exporten `Sharjeelbaig/whisper-tiny-ar-quran-onnx` på fast revision.
Kodaren körs i fp32 (den kvantiserade kraschar, ConvInteger saknas), avkodaren i q8.
Cirka 67 MB, hämtas en gång och cachas. Den allmänna whisper-tiny tas bort som
reserv: den hör "المستطيع" för "المستقيم" och skulle döma fel.

Vokalmodell (dator): `rabah2026/wav2vec2-large-xlsr-53-arabic-quran-v_final`
(Apache-2.0 vid använd revision, senare versioner CC BY-NC 4.0; CTC, skriver
alla vokaltecken, ingen språkmodell, tränad bara på rätt läsning) via 4-bitars
ONNX-exporten `mostafanewir70/quran-recitation-ctc-onnx` på fast revision,
cirka 241 MB. På telefon används den inte än (minnet, se WORKLOG).

## Tajweedfärger

Reglerna gissas inte ur bokstäverna. `lib/quran/rules/<sura>.json` är en tabell
på Dugsis egna ordindex (per vers: `[ord från 1, [regler]]`), byggd i labbet ur
cpfair/quran-tajweed (CC BY 4.0, ändrad, se `THIRD_PARTY.md`). `loadSurah` hämtar
den tillsammans med surans text, och `lib/tajweed/table.ts` lägger den på orden:
`hamzat_wasl` och `silent` färgas aldrig, `madd_natural` bara i Al-Fatiha, och
`shaddah` läses ur texten. Al-Fatiha följer samma tabell; bara tafkhim är märkt
för hand. Tabellen färgar bara; det är tajweedörat nedan som dömer.

Sidan har **tre färger** från början (`FAMILIES` i `lib/tajweed/rules.ts`): röd
för att dra ut, grön för näsljud, blå för studs. En färg per regel målar två ord
av tre i så många toner att texten blir svårare att läsa; det finns kvar för den
som väljer Alla regler, och då gäller den första regeln i `PRIORITY`. Inget rosa
(Mahad 2026-12-28, provas i testet). `ColourNotes.tsx` förklarar just de färger
som syns, vid sidan och i versens blad (där står ett ord under alla sina regler).
En färg visas bara där den förklaras: aldrig i Läs själv, där grönt betyder rätt,
och aldrig när ord är dolda. Inställningar från före detta räknas om
en gång (`edition` i `lib/settings.ts`).
Färgerna är variabler i `app/globals.css`, en uppsättning per tema, med minst
4,5:1 mot papper och kort (`test/tajweed-colours.test.ts`).

## Tajweedörat

```
placerad bit (ljud + textord) ─► tajweed-worker: tajweed-v2, 42 tecken per 20 ms
                                        │
public/sounds/<sura>.json ─► expectedSound (så ska orden låta, andetag för andetag)
                                        │
                                        ▼
                    judgeSound: felets sannolikhet mot rättens + längd i egna räkningar
                                        │
                                        ▼
            tajweedReport ─► anmärkningar bredvid poängen, aldrig i den
```

- Modellen dömer aldrig. Den skriver hur det lät; `lib/tajweed/judge.ts` räknar.
  En regel är bruten bara när felet förklarar ljudet klart bättre än den rätta
  läsningen **och** ljudet var kortare än gränsen i läsarens egna räkningar
  (halva medianen av hans naturliga madd). Alla gränser bor i `lib/tajweed/limits.ts`.
- `public/sounds/` håller varje ord i fyra former (mitt i, stannar, börjar,
  ensamt), byggda av `scripts/tajweed/build-sounds.py`. De hämtas per sura och
  ligger utanför bygget: 13 MB genom webpack tog slut på minnet. Sex verser har
  annan ordindelning än källan och döms inte (`test/tajweed-sounds.test.ts`).
- Regelnamnen i ljudfilerna och i färgtabellen (`lib/quran/rules/`) måste vara
  desamma. Ett test jämför dem för hela Koranen.
- Örat får mer ljud än lyssningsmodellen: 0,3 s före och 0,6 s efter biten, men
  inget av grannbitarna (`cutForEar` i `recite-engine.ts`). Bitarna klipps tätt
  intill det starka ljudet, och qalqalahns studs är svag.
- `lib/tajweed/piece.ts` avgör vad som får dömas: bara placerade bitar, aldrig
  ord som hördes som något annat eller deras grannar, aldrig kantordet där
  tystnaden mot nästa bit är så kort att den kan ligga inne i ordet, aldrig
  orden där två verser möts i samma andetag, aldrig de två orden närmast en bit
  som inte kunde placeras (den kan vara resten av ordet). En anmärkning står bara om varje
  gång ordet sades hittade felet. `lib/listen/tajweed-pass.ts` kör modellen när de andra två
  är lediga, högst 30 s efter stopp.
- `components/TajweedReview.tsx` visar anmärkningarna, `lib/tajweed/remark.ts`
  äger orden. Kontrollerades inget sägs det, med skälet.
- På dator förvalt på. På telefon av tills det provats (`?tajweed=on`), med samma
  krockvakt som vokalmodellen (`lib/crashGuard.ts`). Ghunnah, iqlab och ikhfa
  shafawi döms men visas inte (`HELD_BACK`) förrän en lärare lyssnat på de flaggade ställena.
- Vad det mättes till: `lib/tajweed/measured.ts`, kört med
  `scripts/eval/tajweed-app.ts` (hela motorn). `scripts/eval/tajweed.ts` mäter
  bara örat, vers för vers, och får inte användas till påståenden om appen.

## Lyssna (shejken)

En motor, `lib/listen-engine.ts`, två lägen som väljs per shejk:

- **Hel sura** (förval när det finns): en mp3-fil per sura från mp3quran.net
  plus deras dokumenterade aya-tider (`/api/v3/ayat_timing`). Ett enda
  ljudelement, så det blir inget glapp mellan ayat på någon enhet, och låst
  skärm fungerar. Hoppa till en aya, upprepa en aya eller ett intervall görs
  genom att söka i filen.
- **Aya för aya** (everyayah): för shejker utan tidsatt helsura, och för
  ord-för-ord-följning där quran-align-tider finns. Nästa aya hämtas med
  `fetch` till minnet i förväg, eftersom iPhone ignorerar förladdning.

Bryts ljudet mitt i en uppläsning hämtar motorn det igen av sig själv (`recover()`),
allt glesare i en halv minut, och fortsätter på sekunden där det bröts (`broke`, som
bara gäller den suran). Ett element som fallerat är dött: `forget()` tömmer det så att
filen laddas från början. Först därefter stannar det och säger till. En ledning som är
öppen men tyst ges upp efter 12 sekunder utan nya data (`watch()`), 20 innan filen
börjat spela, och då tar det upp till ungefär en minut innan felet visas. En långsam
ledning där något kommer ges aldrig upp, och en versfil hämtas bara en gång åt gången
(`coming`), hur många som än frågar. Paus avbryter alltid
försöken, och ett ljudelement pausas så fort ett avbrott märkts, annars börjar det av
sig självt när ledningen vaknar. Har inget hörts än sägs det redan efter ett par
försök, för då är det oftast nätet eller filen som saknas.

Spelknappen byts aldrig mot en snurra. Laddning visas bredvid.
Vid surans slut värms nästa surafil upp i förväg och spelningen fortsätter själv.

Loopar (från–till, antal, stopp eller fortsätt) bor i motorn själv; de
mättes i webbläsaren och i BOB:s ljudattrapp, inte i enhetstester.
Underkänns en suras aya-tider (Hudhaify, vissa Al-Fatiha-filer) spelas den aya
för aya från everyayah i stället.

## Klicka och markera

- Tryck på en aya-markör: i Lyssna läser shejken därifrån, i Recitera just
  den ayan (med sin egen röst även för helsura-shejker).
- Tryck på ett ord: versens blad med betydelse, lyssna, öva, spara och dela.
- "Upprepa några verser" i bladet: från, till, 1/3/5/7 gånger eller tills stopp.
- Markera text med fingret eller musen: då går just de verserna att lyssna på.
- Varje fel i historiken har Lyssna och Öva, som öppnar just det stället.

## Dua

Alla 267 duor ur Hisn al-Muslim, med rätt duor för stunden först.

- **Data.** `scripts/dua/hisn-raw.json` är källans text orörd. `clean.mjs`
  städar med regler, `corrections.mjs` rättar vokaltecken och translitteration ord för ord
  (källa per rad, bygget stoppar om en rättning ändrar bokstäver, listan skrivs
  till `docs/dua-corrections.md`), `overrides.mjs` rättar för hand (varje rättning säger
  varför och stoppar bygget om den inte längre träffar), `build.mjs` skriver
  `lib/dua/data.json`. Ändra aldrig data.json för hand. Koranverser hämtas ur
  appens egen låsta text, aldrig ur duakällan.
- **Tiden.** `lib/dua/now.ts` är en ren funktion av klockan och bönetiderna.
  `moments.ts` säger vilka duor som hör till vilken stund, efter bokens egna
  ord. Den som läser får aldrig texten utbytt mitt i: sidan erbjuder den nya
  stunden i stället.
- **Filtret** (`filter.ts`) bor i adressen, så en vy kan delas och backas.
  Sökningen (`search.ts`) går alltid genom alla duor.
- **Ljudet.** `player.ts` har ett enda ljudelement (en telefon låter bara det
  element man tryckt på spela vidare själv). `lib/sound-focus.ts` ser till att
  bara en röst hörs i hela appen. Inspelningarna strömmas från hisnmuslim.com.
  Läser en inspelning morgonens ord där kvällens står på skärmen sägs det.
- **Räknaren** (`counts.ts`) bor bara på enheten och börjar om 03.00.

## Form

Mahads val 2026-12-28 bland tre versioner: **Boken** när man läser Koranen,
**Himlen** på startsidan och bönetiderna. Klassiskt och rent, så enkelt att ett
barn klarar det, inte barnsligt. Inga levande varelser, inga poäng, ingen reklam.

- **Himlen** (`Himmel.tsx`, `lib/sky.ts`): färgerna räknas ur dagens bönetider.
- **Boken** (`BookView.tsx`). Läsarens plats är alltid EN vers; vilka sidor som
  ligger uppe följer av den (`lib/quran/book.ts`, ren och testad). Bokstäverna
  mäts (`fit`) så att sidans femton rader fyller ramen. Två sidor när skärmen är
  minst 1200 gånger 880, annars en. Sidan 1 ligger till höger; framåt är åt vänster.
  En rad med lite text skrivs större (`--fill`, högst 1,25), så att orden står
  tätt som i tryck i stället för att dras isär.
- **Bladet vänds** (`lib/page-turn.ts`, geometrin i `lib/quran/leaf.ts`, ren och
  testad): hörnet lyfts, bladet viks, baksidan syns och nästa sida ligger under.
  Det är bara en bild ovanpå, gjord av kopior: läsarens plats är redan bytt, så
  inget väntar på rörelsen. Under fingret läggs nästa sida ut osynligt först
  (`held`), bladet följer handen och faller tillbaka om man släpper tidigt. Varje
  nytt drag är ett nytt grepp (`Grip`); vänder någon annan sidan släpps det.
- Fyra knappar under sidan och inget mer: bläddra, lyssna, läs själv, bläddra.
  Allt annat bor i ett blad (`OptionsSheet.tsx`) och på `/settings`, byggt av
  samma delar (`SettingsParts.tsx`).
- **Språk.** `useT()("svenska", "English")` där orden används. Svenska är förval.
- Sidorna fyller skärmen (`--gutter`). Fyra platser: flikar längst ned på
  telefon, i raden överst från 1024 px. I Boken viker flikarna för sidans knappar.
- Rörelse: 120 ms på tryck, 240 till 280 ms på byten, ett blad
  620 ms, ingen när man bett om det.

## Sparande

- Varje tillförlitligt försök sparas lokalt för alla, inte bara inloggade
  (felet på `Reciter.tsx:679` rättas), och synkas som förut när man är inloggad.
- Fel sparas med typ och stabil nyckel (sura, aya, ordindex) i den befintliga
  `mistakes`-kolumnen (jsonb), bakåtkompatibelt, ingen migration.
- `lib/memory/` (ren) härleder svaga ställen: per ord och aya hur ofta, vilken
  sorts fel, vad du sa i stället, förväxlade ayat, tvekan, och när det är dags
  att repetera (Leitner-lådor). Rättat i senare försök räknas ner.

## Testning

- `scripts/browser/book.py` läser den byggda appen i Chrome: alla 604 sidor mot
  datan, ord för ord, rad för rad, i rätt ordning och innanför ramen, och hur
  boken bläddras, lyssnas och läses; `paper` provar bladet, `colours` färgerna
  och `sound` en ljudfil som bryts, nekas eller tystnar. Kör den efter varje ändring av Boken.
- Modellens riktiga utdata på 145 inspelningar (mästare, rätta läsningar, en
  vers överhoppad, ett ord utbytt) räknas i `test/corpus.verdict.test.ts`: falska
  anklagelser mot ett tak som bara får sänkas.
- Rena kärnor har enhetstester mot facit: follow (`test/follow.test.ts`),
  segmentern, sammanslagningsregeln (`test/policy.test.ts`), svaga ställen
  (`test/weak-spots.test.ts`) och aya-tidernas tolkning
  (`test/surah-timing.test.ts`, mot sparade svar från mp3quran).
- Riktiga transkriptioner från modellen (Alafasy, Husary, syntetiska fel med
  överhoppad aya, fel ord, upprepning) ligger som fixturer, så spåraren prövas mot
  modellens faktiska utdata och inte mot påhittad text.
- Vokaldomaren mot facit: `test/vowel-judge.test.ts` (CTC-sannolikheten mot
  PyTorchs ctc_loss, marginaler och fynd mot Python-mätningen på samma
  modellutdata, sparade i `test/fixtures/ctc/`), `test/vowel-pass.test.ts`
  (fynden landar på rätt textord och styr markeringarna), `test/ctc-text.test.ts`
  (alla 77 429 Uthmani-ord har modellens stavning och det är samma ord).
- `scripts/eval/vowels.ts` mäter vokaldomen på riktiga ljudfiler genom appens
  egen motor (`ReciteEngine`: segmenterare, lyssningsmodell, följare,
  vokalmodell, bok, dom) med en låtsaswebbläsare (`test/support/fake-browser.ts`,
  delad med motortestet). Skillnader mot appen: modellerna körs i
  onnxruntime-node i stället för WebGPU/WASM, ljudet är filer och inte en
  mikrofon, och varje bit väntas in. Skriver också vad domen blir utan
  vokalmodellen (telefonen). Talen som README och /about nämner bor i
  `lib/listen/vowel-measured.ts`.
- Tajweeddomaren mot facit: `test/tajweed-judge.test.ts` (sju inspelningar, mel,
  kvoter och längder mot den Pythonkod som gränserna mättes med),
  `test/tajweed-sounds.test.ts` (hela Koranens ljudskrift mot texten på skärmen)
  och motortestet (`test/recite-engine.test.ts`).
- `scripts/eval/transcribe.ts` kör segmenter → modell på riktiga ljudfiler i
  Node och skriver fixturer; `scripts/eval/follow.ts` skriver domen för varje
  fixtur. Körs för hand, inte i CI.
