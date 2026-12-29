# Dugsi — arbetslogg

## NEEDS-DECISION

0. **Tajweed: en lärare bör bekräfta tre rättningar i tabellen** (يَـٰٓـَٔادَمُ munfasil, första madden i هَـٰٓؤُلَآءِ munfasil, تَبُوٓأَ i 5:29 muttasil). De två källorna säger olika och rättningarna bygger på reglernas definition.
1. **Ord-för-ord under lyssning för fler shejker.** Quran.com har sammanhängande
   surafiler med tider per ord för 14 shejker (`api.qurancdn.com`, öppen CORS),
   men det är deras interna API utan publicerade villkor för tredje part. Därför
   används det inte. Med det skulle ord-för-ord och glappfritt gå att få samtidigt.
   Mahads beslut.
2. **Hur Mahad provar på telefonen.** GitHub Pages är produktion (allt på `main`
   deployas). Alternativ: (a) lokal https-server på wifi, (b) förhandsdeploy på
   Vercel, (c) merga. Ingen deploy görs utan ja.
3. **Ska ett ljudlikt bokstavsbyte synas?** ح för ه, ص för س, ق för ك: i dag
   blir ordet "nästan rätt" (gult, delpoäng, sparas inte som fel), aldrig
   "rätt" och aldrig "fel". Modellen kan inte skilja elevens makhraj från sin
   egen stavning. Alternativ: (a) som nu, (b) inte visa alls (räkna som rätt),
   (c) räkna som fel (anklagar rätt läsning när modellen stavar fel). Följd av
   (a): korta ord som قل/كل blir också "nästan rätt" (34 ordformer). Mahads beslut.
4. **Får ett hört ord på högst två bokstäver kallas fel?** ("من", "لم", "لا").
   Uppmätt: av 20 falska fel på 40 färska rätta läsningar är 10 sådana, och 1 av
   2 hos de försämrade mästarna. Inget av de 48 riktiga felen som fångades i
   felkorpusen var så kort, men den korpusen saknar byten mellan korta ord, och
   "من" för "ما" eller "لم" för "لن" är klassiska elevfel. Alternativ: (a) som
   nu, korta ord kan bli fel, (b) korta ord blir "kunde inte höra" (halverar de
   falska felen och missar elevens korta byten). Mahads beslut.
5. **Ska poängen spegla ohörda ord?** I dag räknas de inte: Al-Fatiha med 6 av
   29 ord mumlade till icke-ord får 90, samma som perfekt (rutan "Not heard 6"
   syns). Alternativ: (a) som nu, (b) ohörda ord drar ned poängen (en mumlare
   får lägre poäng, men också den som läser i brus eller med dålig mikrofon).
   Mahads beslut.
6. **Får ett överhoppat ord på högst två bokstäver ("لا", "من", "في") dömas
   överhoppat?** I dag aldrig inne i en bit: modellen tappar sådana ord i
   sammanhängande tal ("fil-arḍ"). Uppmätt: utan regeln blir 1 av 40 färska
   rätta läsningar felaktigt "överhoppad", med regeln fångas 0 av 154 verkligt
   överhoppade korta ord (syntetiskt prov, Naadir), förut 92. Alternativ:
   (a) som nu, aldrig, (b) döm dem som andra ord (fler falska överhopp när
   modellen tappar ett kort ord). Beslutet togs av mig i runda 4 utan att
   läggas här; det är Mahads.
8. **Vokalmodellen på telefon.** Den nya vokalmodellen (241 MB) körs bara på
   dator. På telefon dömer lyssningsmodellen vokalerna som förut (fångar 34 av
   56 avsiktliga fel mot datorns 41). Skälet: en iPhone-flik som håller för
   mycket laddas om, och det är inte prövat på en riktig telefon. Prov utan risk
   för andra: öppna sidan en gång med `?vowels=on`. Tillägget försvinner ur
   adressen direkt och valet sparas på telefonen (`?vowels=off` stänger och
   nollställer). Laddas sidan om medan modellen kör stängs den av på den
   telefonen, och ett nytt `?vowels=on` ändrar inte det; "Try it again" under
   mikrofonens pil gör det. Alternativ: (a) som nu, dator först, (b) på för alla
   telefoner, (c) på för telefoner med WebGPU efter Mahads prov. Mahads beslut,
   gärna efter provet.
9. **Vokalmodellens licens.** Revisionen Dugsi använder står som Apache-2.0,
   både i exporten (2026-10-05) och i modellförrådet när vikterna lades ut. Den
   10 december 2026 ändrade upphovsmannen licensraden i sitt förråd till
   CC BY-NC 4.0 (bara den raden), och träningsdatans beskrivning nämner både
   Apache-2.0 och CC BY-NC-SA 4.0. Dugsi är gratis och utan reklam, så båda går
   att följa i dag. Om Dugsi någon gång ska kosta pengar är det oklart om
   modellen får vara med. Texten den dömer mot är Tanzils (CC BY 3.0, får inte
   ändras); modellens upphovsman har lagt till ett tatweel under vissa små alif,
   vi har inte ändrat något. Alternativ: (a) behåll, (b) fråga upphovsmannen om
   villkoren, (c) byt eller stäng av modellen. Jag är inte jurist. Mahads beslut.
7. **Hur strängt ska ordslut (kasusändelser) dömas?** Vokalfel i ordslut
   (rabbu för rabbi, māliku för māliki) fångas till 67 %, men det är där
   modellen gör flest egna vokalfel på rätt läsning (Qahtani "الرَّحْمَنُ",
   "أَنْعَمْتُ" i brus/eko). Uppmätt på domnivå: falska vokalfel 0,05 % av orden
   hos Majed, 0,2 % hos rena mästare, 0,7–1,3 % i försämrat ljud. Alternativ:
   (a) som nu, ordslut döms (utom före en paus), (b) bara vokaler inne i ord
   (fångar 44 %, nästan inga falska), (c) ordslut visas som "kolla slutet"
   utan att räknas som fel. Mahads beslut.
   *Uppdatering runda 6:* med vokalmodellen (dator) fångas ordslut 26 av 29
   och inne i ord 22 av 27 av vokaldomaren för sig, utan falsklarm hos 14
   mästare (alla röster modellen är tränad på, se runda 7). Frågan gäller nu
   främst telefonen (NEEDS-DECISION 8).
13. **Ska vokaldomarens gräns höjas från 5 till 8?**
   Hos vanliga läsare gav den 11 larm på 2 430 ord. Med gräns 8 hade det blivit
   2, och 37 av 56 avsiktliga fel fångats i stället för 41. Alternativ: (a) som
   nu, (b) gräns 8 efter ny mätning på annat ljud. Rekommendation: (b), eftersom
   fel dom är värre än ingen dom. Bäst vore att en kunnig läsare lyssnade på de
   11 ställena först. Mahads beslut.
10. **Får ett vokalfel visas på ett ord som lyssningsmodellen inte fick ihop?**
   Runda 7 mätte hela appen: vokaldomaren för sig hör 48 av 56 fel, men skärmen
   visar 41. Sex av de sju som försvinner hör vokalmodellen tydligt (marginal 9
   till 13), men lyssningsmodellen skrev något som inte är ett ord
   ("النُّحْمَنِ"; i det sjunde placerades biten inte alls), och ett sådant
   ord blir "kunde inte höra" och döms aldrig. Alternativ: (a) som nu, (b) låt
   vokalmodellen döma ordet ändå när den hör ordets bokstäver tydligt (fler
   riktiga fel visas, falska larm måste mätas om). Mahads beslut.

11. **Ska ghunnah, iqlab och ikhfa shafawi visas?** Örat dömer dem men säger inget (`HELD_BACK` i
   `lib/tajweed/limits.ts`). En lärare behöver lyssna på 42 korta ställen
   (`~/Projekt/dugsi-tajweed-lab/resultat/lyssna-anvandare.json`), ungefär en
   kvart. Är de flesta riktiga fel: slå på. Annars: höj gränsen. Mahads beslut.
12. **Tajweedörat på telefon.** 26 MB och en tredje modell i minnet. Av tills
   Mahad provat med `?tajweed=on` på sin telefon; laddas sidan om medan den kör
   stängs den av av sig själv. Mahads beslut efter provet.
14. **Får duatexten från hisnmuslim.com ligga i appen?** Sajten anger ingen
   licens. Boken sprids fritt och sajten har ett öppet API, men skriftliga
   villkor finns inte. Alternativ: (a) som nu, med källan namngiven och ljudet
   strömmat därifrån, (b) skriva till sajten och fråga, (c) byta till en källa
   med MIT-licens, som har färre duor och inget ljud. Mahads beslut.
15. **Vem bekräftar arabiskan i duorna?** 87 vokalrättningar är belagda mot
   hadithsamlingar och Koranen, men ingen kunnig människa har läst dem. Listan
   ligger i `docs/dua-corrections.md`. Två läsningar är val mellan kända
   varianter: 85 (`وَشِرْكِهِ` eller `وَشَرَكِهِ`) och 144 (`قَدَرُ اللَّهِ` eller
   `قَدَّرَ اللَّهُ`). I 171 har källan `وَأَحْيِي`, Abu Dawud 1176 och Malik 450
   `وَأَحْيِ`; en bokstav ändras inte utan en människa. Två granskningar har
   hittat fel i arabiskan, så hela texten bör läsas av någon kunnig innan den
   sprids brett. Mahads beslut.

## 2026-12-29 — Uppläsningen går vidare av sig själv

Vid provet av den riktiga sidan tystnade uppläsningen i 2 av 27 försök. En egen
ljudserver som bryter mitt i en vers visade varför det kan hända och ett värre fel:

- Ett enda felsvar från ljudservern stoppade uppläsningen direkt.
- Efter ett avbrott hjälpte inte ett nytt tryck på Lyssna: motorn flyttade bara
  fram i samma döda ljudelement.
- En ledning som tystnar utan att brytas väntades på för evigt.

Nu hämtas ljudet igen av sig självt i ungefär en halv minut, från sekunden där det
bröts (upp till en minut när ledningen bara är tyst). Paus avbryter. Att de två avbrotten berodde på just ett felsvar är troligt,
inte bevisat: de gick inte att återskapa med loggning på.
Alternativ: visa felet direkt med en knapp. Förkastat, den som lyssnar utan att
titta på skärmen ska inte behöva trycka.

Naadir fällde första försöket (`c5772d5`): valde man en ny sura och ljudet bröts innan
den kommit började den på den gamla surans sekund, och efter att motorn gett upp kunde
ett väntande ljudelement börja av sig självt. Sekunden hör nu till sin sura, och
elementet pausas så fort avbrottet märkts. Även hopp och första start vaktas.
Andra försöket (`9576c84`) gav upp på en långsam ledning vers för vers: vakten såg bara
ljudelementet, inte filen som var på väg med `fetch`. Nu räknas den, och samma fil
hämtas inte två gånger, vilket halverar väntan på långsamt nät.

Dessutom: Förra sidan gäller medan nästa suras text hämtas, inställningen säger
när färgerna syns, och inställningarna och versbladet ryms på 320 px.

## 2026-12-28 — Naadirs NOT CLEAN på PR 20: draget som åts upp

- Ett drag tillbaka medan bladet ännu föll ärvde det förra greppet och räknades
  som ångrat: boken stannade på fel sida, 10 av 10 inom 300 ms. Nu är varje drag
  ett nytt grepp. Samma sak när Sheikhen vände under fingret eller skärmen vreds.
- Läs själv hade färgade ord utan förklaring, och där betyder grönt rätt. Inga
  regelfärger där nu, inte heller när ord är dolda. Alternativ: nyckel även där,
  men då betyder grönt två saker.
- Provet för ordavstånd mätte ordens rutor, som alltid fyller raden, och kunde
  inte falla. Det mäter bokstäverna nu, med och utan fyllningen.
- Röd säger "oftast 4 till 6 takter"; Madd Munfaṣil läses också med två.
- Ett ord med flera regler står under alla i versens blad, och alla ord är med.

Proven skrevs först och föll 15 gånger på koden utan rättningarna.

## 2026-12-28 — En riktig bok att läsa i

Mahads fyra frågor efter publiceringen, och vad som låg bakom dem:

- **"varför har al baqarah bara 2 aya"**: tvåan var sidnumret, utan ord intill.
  Alla 286 verser fanns (räknade på livesidan). Raden säger nu "286 verser" och
  "sida 2".
- **"varför vänder sidan inte blad"**: bytet var ett glid på 8 procent. Nu viks
  bladet. Valt: rena transformer på kopior av sidorna. Alternativ: rotateY (blir
  en stel skiva, inte papper), canvas (texten blir en bild), ett bibliotek.
- **"varför finns inte noter och olika färger"**: de fanns, avstängda och gömda i
  inställningarna. På från början nu. Första försöket med alla 18 färger gjorde
  sidan svårare att läsa; därför tre, och alla regler för den som väljer det.
- **"orden är långt ifrån varandra"**: den bredaste raden styrde storleken och
  resten drogs isär. Glesa rader skrivs nu större. Mellanrummet i mitten av
  fördelningen var 0,44 em och är under 0,3.
- **"inga rosa tack"**: tre av tonerna i läget Alla regler var rosa. Bytta, och
  ett test säger nej till rosa.

Proven i alla storlekar fångade två fel på vägen: versringarna växte med raden
och sköt isär sidan på dator, och märken under sista raden nådde sidnumret.

## 2026-12-28 — Naadirs NOT CLEAN på PR 19: sidan man bläddrat till

Fem fel, alla rättade. Det tyngsta: den som bläddrade medan Sheikhen läste (eller
under egen läsning) och sedan stoppade fick en bok som stod still medan rubriken
gick vidare. Nu gäller en regel: **den sida som ligger uppe är där läsaren är**,
också när rösten tystnar, och rubriken säger alltid den sidans nummer.

- En rad med sidnummer öppnar den sidan, också för suran man redan är i.
- Visa ord och Visa versen utgår från sidan som ligger uppe, och vänder blad om
  nästa gömda ord står på en annan.
- Bladen tar fokus när de öppnas och lämnar tillbaka det när de stängs.
- Egen sida för adresser som inte finns, och fliktitlar på båda språken
  (`lib/titles.ts` äger dem).
- Versringarna går att träffa i 44 px, knappraden får plats ner till 320 px.
- Första versionen av provet för bläddringen gick igenom även utan rättningen.
  Det skärptes tills det föll utan den och höll med den.
- Naadir dömde CLEAN på `77f892e` med tre småfel, rättade efteråt: versringens
  tryckyta växer bara på höjden så att gömda ord bredvid går att trycka på, den
  som tittar framåt och tillbaka behåller sin vers, och fokus hittar hem också
  när ett blad öppnat ett annat.

## 2026-12-28 — Himlen och Boken

Mahad var besviken på hela utseendet. Han valde bland tre färdiga versioner:
Boken när man läser Koranen, Himlen på startsidan och bönetiderna.

- `SurahView` och dess rullning är borta. En sida i taget (två på bred skärm)
  och en vers som plats; `lib/quran/book.ts` äger regeln. `lib/quran/verse-at.ts`
  och dess prov gällde rullningen och är borta med den, `scripts/browser/places.py`
  ersatt av `book.py`.
- Lyssna är förval i stället för att recitera: det går utan mikrofon.
- Betydelsen är på från början, på svenska, också för den som har sparade
  inställningar från före språkvalet. Egna val efter det rörs inte.
- Resultatet säger "10 av 11 ord är rätt" i stället för poäng.
- Fel som proven hittade: versmärkena hade fast storlek, så täta rader stack ut
  (sidan 585); mätningen nollställde rullningen så att en sökt vers hamnade
  utanför bild; inställningssidan ritades olika på server och telefon.
- `react-virtuoso` är borta ur paketen.

## 2026-12-28 — Naadirs tredje NOT CLEAN på PR 18: skroll uppåt

På vägen upp fastnade rubriken, och därmed platsen och mikrofonen, på en vers som
låg nedanför skärmen. Proven skrollade bara nedåt.
- Vilken vers läsaren är vid räknas i `lib/quran/verse-at.ts`, en ren funktion med
  egna tester. En rad som inte syns räknas aldrig.
- Platsen kontrolleras en gång till när listan har mätt sina sidor, för det
  flyttar raderna utan att någon skrollar.
- Efter en dom släpper spärren när läsaren gått till en vers eller kommit förbi
  den försöket började vid. Uppe vid resultatet gäller försökets vers igen.
- `lib/switch-mode.ts` byter mellan Listen och Recite vid rubrikens vers. Är man
  utanför övningsintervallet släpps det.
- Raden "Continuing from verse" bestäms en gång när suran öppnas. Den kom och gick
  ovanför texten och flyttade sidan 34 pixlar vid varje sökning.
- `places.py` har delarna `sweep` (upp och ner, tre skärmar, med översättning) och
  `range`.

## 2026-12-27 — Naadirs andra NOT CLEAN på PR 18: var recitationen börjar

Sidan hittade rätt vers, men följaren började någon annanstans: upp till 18 verser
före, eller mitt i en ny sura. Rubriken och inspelningen räknade ut platsen var
för sig.
- Recitationen börjar nu vid versen rubriken visar (`getReaderPosition`). Inget
  eget värde i `Reciter` längre.
- Versen är den första som börjar i skärmens övre del, rad för rad
  (`data-begins`), inte första versen på sidan eller uppslaget.
- Resultatet flyttar inte platsen (`resultFrom`), och "Try again" går tillbaka
  till versen försöket började vid.
- Resultatet visas direkt i stället för att glida fram. Glidningen stannade
  halvvägs i långa suror, så varken domen eller versen syntes. Naadir hade inte
  det med; det syntes på skärmbilden.
- "Start from the beginning" gäller även efter omladdning, och lyssna med
  `?from&to` öppnar vid `from`.
- Byte mellan Listen och Recite går att göra från spelaren där man är ("Recite
  from here", "Switch to listening"). Knapparna högst upp kräver att man skrollar
  dit, och då blev vers 1 platsen. Provet klickade för fort för att se det; nu
  körs den delen med åtta gånger långsammare processor.
- `places.py` har två nya delar som trycker på mikrofonen: `mic`, och `again`
  som läser 5:109 ur en ljudfil, får domen och försöker igen.

## 2026-12-27 — Naadirs NOT CLEAN på PR 18: hoppen och platsen

Sju fynd. I Recite gick bara första hoppet fram, en gammal sökning kom tillbaka
och skrev över "Continue", en vriden platta tappade platsen, och på bred skärm
landade hopp bakom spelaren. Roten var en och samma: fyra ställen flyttade sidan
var för sig, och Virtuoso drog emot.

Nu finns ett mål i taget i `SurahView`: en vers någon bett om, platsen man läste
på, eller samma vers när sidan läggs om. Målet står tills versen legat still.
- Ett hopp görs en gång (`jumpLanded`), och en sökt vers glöms när man läst vidare
  (`movedOn`). Att öppna en sura räknas inte som att ha läst den.
- Listan flyttas bara genom Virtuosos `scrollToIndex` med exakt höjd. Flyttar man
  fönstret bredvid drar de åt varsitt håll, uppmätt 80 gånger i sekunden.
- `scripts/browser/places.py` prövar allt detta i Chrome.

Dessutom: surans namn får plats på 360 px (namnet öppnar sökningen där), sökning
och surabyte är spärrade under inspelning, Enter fungerar innan träffarna kommit,
och spelaren tar en rad på liggande telefon.

## 2026-12-27 — Hitta i Koranen, versmenyn och uppslaget

Mahad skickade luqmaninstitute.net och quran-desktop.com: "använd dessa och
hitta egna quran sidor för att göra den bästa appen". Sedda: de två, quran.com,
quranwbw.com, quranflash, tanzil.net och tarteel.ai (KSU:s läsare laddade
aldrig). Det Dugsi saknade och nu har:

- **Sök i hela Koranen**: surans namn, "67:5", "page 440", "juz 30" eller ord på
  arabiska, latinska bokstäver, engelska, svenska och somaliska. Juz och sparade
  verser i samma ruta (`SurahPicker`, `lib/quran/search.ts`).
- **Tryck på en vers**: betydelse, lyssna, upprepa, öva, spara, kopiera, dela som
  bild (`VerseSheet`). Spärrad medan mikrofonen är på, och för verser med dolda
  ord. Versmärket spelar som förut.
- **Uppslag på dator** (från 1200 px): udda sidan till höger. Med översättning
  står betydelsen bredvid versen. Spelaren tar en rad.
- **Fortsätt där du slutade** på startsidan (`reader-store`, bara i telefonen).
- **Svenska och somaliska** från QuranEnc, oförändrade, med noter och version.

Rättat på vägen:
- Engelskan i Al-Fatiha var inte Saheeh Internationals ord fast appen sa det, och
  5 745 verser saknade skiljetecken i slutet. Nu tas allt ordagrant från Tanzil
  (`scripts/build-english.py`) och låses med SHA-256. Arabiskan är orörd.
- En rad i mushafen kunde bli 3 px för bred: versmärkenas marginaler räknades inte.
- Fel ord har också ett streck under sig, för den som inte ser skillnad på färgerna.

Valt bort: ord för ord (oklara eller icke-kommersiella licenser) och inbyggd
tafsir (upphovsrätt). Versmenyn länkar till tafsir på quran.com i stället.

## 2026-12-27 Fel, överhoppade och ohörda ord går att se

Mahad sa ja till guldbrunt för fel i ljust läge och tydligare grå ord.

- Ny färg `--wrong` för fel ord: `#9e5b00` i ljust läge (förut `--warn`, 2,4 mot
  sidan, nu 5,2), samma gula som förut i mörkt. `--warn` är kvar för ringar och
  staplar och i blandningen för "nästan rätt".
- `--muted` är mörkare i ljust läge (3,5 till 5,1) och ljusare i mörkt (4,6 till
  5,2). Den färgar också staplarna för nya suror i listan över suror.
- Ord som inte hördes är inte längre genomskinliga (1,9 och 2,3) utan grå med ett
  streckat understryk. Strecket behövs: för den som är rödgrönt färgblind ser
  grått och grönt likadana ut. Överhoppade ord har kvar sina prickar.
- Appens texter säger guld och grått i stället för gult, rött och blekt. Startsidan
  lovade rött, men inget ord på sidan blir rött.
- Misstagslistan: det hörda ordet är isolerat (U+2068, U+2069), annars hamnade
  siffran i "4×" inne i det arabiska citatet.

## 2026-12-27 Mörkare grönt, sidnumret, gul och röd text

Mahad sa ja till de tre punkter som var kvar efter PR 15.

- `--good` i ljust läge `#17915f` blev `#10774e`, samma nyans men mörkare: 3,9 till
  5,4 mot sidan. "Nästan rätt" blandas ur den och följer med, 3,6 till 4,5.
- Sidnumret under Quransidan: 3,3 till 6,2.
- Bärnsten och röd text i resten av appen är guldbrun och `--bad` (nu `#b92d22`).
  De följer mörkt läge, vilket Tailwinds fasta färger inte gör. Poängen i listan
  över suror står i bläck, stapeln bredvid har färgen. Text i `text-emerald` var
  för mörk i mörkt läge och är nu `emerald-bright`.
- Avklarade ord i misstagslistan är inte längre genomskinliga, de saknar platta.
- **Inte ändrat, Mahads val:** ett fel ord på Quransidan är gult (`--warn`, 2,4) och
  ett överhoppat grått (`--muted`, 3,5) i ljust läge. Gult för fel bad han om.
  Ord under läsning tonas med flit och får sin färg när de dömts.

## 2026-12-27 Läsbara rader på recitationssidan, typsnitten i repot

- Statusraderna, ställningen och resultatets småtext hade `ink/40` till `ink/60`,
  kontrast 2,3 till 4,1 mot kortet. Nu `ink/70` (5,2 till 5,5). Bärnstensfärgad
  text (3,1) är guldbrun, röd feltext är bläck i en röd ruta, eftersom den röda
  var för mörk i mörkt läge. Ordet som är dolt på sidan är blekt med flit.
- `test/contrast.test.ts` räknar varje `text-ink/N` mot appens bakgrunder i båda
  lägena och kräver 4,5.
- Typsnitten hämtades från Google vid varje bygge, och första publiceringen av
  PR 14 föll på det. Filerna ligger nu i `app/fonts`, samma bytes som förut.

## 2026-12-27 De fyra delarna slås ihop

Mahad sa ja till att publicera PR 10, 11, 12 och 13. De slås ihop på
`release/duor-och-tarteel`, så att sidan uppdateras en gång och domen gäller
det som går ut.

- Krockar i fyra filer. Duornas två beslut heter nu NEEDS-DECISION 14 och 15,
  eftersom 8 och 9 var tagna av vokalmodellen. Raden på /about om att madd
  gissas ur ordtider är borta, för den klockan finns inte längre.
- **Sökningen:** "difficult" ströks när något annat ord var ett sökord, och då
  gav "difficult to focus in prayer" inget svar. Nu kommer ämnet först och
  duan för det svåra efter. `bossen` och "går fel" hittar också rätt.
- Kommentaren om vem som läser i de öppna klippen säger bara det källan säger.

## 2026-12-27 Tajweedörat

Mahad ville ha Tarteel tio gånger bättre. Så blev det inte överallt, och det
sägs här rakt: tajweed går från en regel (madd lazim, gissad ur ordets längd)
till åtta som visas och fyra som döms i tysthet. Den missar de flesta felen. Bokstäver och vokaler är som förut.

**Valet.** Mätningen gjordes i ett eget labb (`~/Projekt/dugsi-tajweed-lab`,
RAPPORT.md: kandidater, licenser, 13,7 timmar mästare, elever, riktiga
användare). Vald: `Hisnlabs/tajweed-v2` (Apache-2.0, 26 MB). Läraren den kommer
ur (2,4 GB) dömde bara något bättre. YouTube laddades inte ned; fria inspelningar
och två samlingar med märkta elevfel användes i stället.

**Så döms det.** `lib/tajweed/judge.ts`, ren aritmetik: felets sannolikhet mot
den rätta läsningens på samma ljud, och längden i läsarens egna räkningar. Båda
måste säga fel. Gränserna (`limits.ts`) är satta så att en mästare nästan aldrig
flaggas.

**Mätt genom hela appens motor** (`scripts/eval/tajweed-app.ts`): ljudet går in
som genom mikrofonen, sedan bitar, lyssningsmodell, följare, öra och rapport.
Node i stället för webbläsaren.

| Ljud | Ställen | Anmärkningar |
|---|---|---|
| 7 osedda läsare, 22 korta suror (här hittades och rättades felen) | 2 244 | 6 (0,27 %) |
| 7 osedda läsare, sura 67, 69, 78, 79, 80 (orörda före första mätningen) | 3 388 | 7 (0,21 %) |
| 55 inspelningar ur `sobolev210/quran-recitation-errors`, klipp där lyssnaren inte märkt något fel | 563 | 4 (0,7 %) |

Munfasil för sig: hos mästarna 7 av 150, alla hos Khalid Jalil, och i de öppna
klippen 1 av 15. Örat mätte Jalils sju till 1,6 till
2,4 räkningar och andra av hans munfasil till 5 till 13. Ingen har lyssnat på
vilket som stämmer, så de räknas som möjliga falska. 15 av 181 suraläsningar
fick minst en anmärkning. I de öppna klippen (oftast under tio sekunder) blev det ingen tajweeddom alls i 285 av 451.

159 elever, 5:109, experten i QDAT. **Alla fel experten hörde räknas**, också de
örat inte kunde döma:

| Fel | Fångade | Falska |
|---|---|---|
| munfasil på två | 12 av 39 | 0 av 103 |
| qalqalah saknas | 15 av 58 | 0 av 101 |
| tydligt nun i stället för ikhfa | 12 av 94 | 0 av 65 |
| naturlig madd för kort | 4 av 11 | 1 av 148 |

20 av 159 fick ingen dom. QDAT står bland modellens egna data, så talen kan vara
något för goda.

**Första granskningen: NOT CLEAN** (Heisenberg, `11d6ecc`, åtta blockerande fel).
- Siffrorna var fel ställda. "13 av 15 munfasil" räknade bara fel som fick en dom.
  Med alla fel var det 13 av 39 för örat ensamt och 8 av 39 genom appen.
- "Iqlab" sades om 496 ord med mim före ba, där det inte finns något nun. Nu
  egen regel, ikhfa shafawi. Fyra yaa-munfasil hette muttasil, haa'um tvärtom, två
  ord hette idgham och imalan i 11:41 shaddah. Tre madd rättade i färgtabellen.
- Falska anmärkningar i andetagets kant: bitarna var klippta så tätt att
  qalqalahns studs inte följde med. Heisenbergs 21 på 3 166 ställen (samma ljud,
  samma suror) blev 6 på 2 244.
- Texten sade emot sig själv ("hold it for about 2. You held it for about 2."),
  munfasil räknades som kontrollerad fast den inte kunde ge en anmärkning, skälen
  till utebliven kontroll var fel och reglaget stod på utan att göra något.

**Andra granskningen** (`95e05c2`): en blockerande mening, att alla munfasil-
anmärkningar föll på en läsare "som läser den på två". Det var en förklaring som
ingen mätt. Rättad, med tre småfel: väntan i 30 s på ljud som redan kastats,
oläslig "You" i mörkt läge, och användarnas nivå som bara stod här.

**Naadirs dom** (`de866b5`): NOT CLEAN på texten om vokalerna (PR 10, se runda
7), och en falsk anmärkning när ett ord delas mitt i. Qurashi 2:13, as-sufahaa:
resten av ordet blev en egen bit som inte kunde placeras, och madden dömdes som
för kort. Nu döms inte de två närmaste orden mot en bit som inte kunde placeras,
och inte heller grannen till ett ord som längdtaket klippt. Allt ovan är ommätt
efter det. Inget elevfel tappades.

**Priset för kantregeln: tyst vid versslut** (mätt av Heisenberg på `95e05c2`). Hos mästarna dömdes 71 av 482
versslut med qalqalah (15 %), mot 84 % inne i versen. Med en sekunds paus mellan
verserna dömdes 14 av 14, med en halv sekund 3 av 14. Det står nu på `/about`.
Lägre `SHORT_GAP_S` ger dem tillbaka, men då måste de falska mätas om.

**Beslut längs vägen.**
- Ghunnah hålls tillbaka: i de öppna klippen flaggades 22 av 79 ställen som en
  lyssnare godkänt. Antingen är det elevernas vanligaste fel eller vårt.
  NEEDS-DECISION 11.
- Iqlab och ikhfa shafawi hålls också tillbaka: i de öppna klippen flaggades 2
  av 3 iqlab, och för ikhfa shafawi finns inga märkta elevfel alls.
- Munfasil: förval två räkningar, alltså ingen anmärkning, eftersom båda
  längderna är kända läsningar. Den som lärt sig 4 till 5 väljer det i Options.
- Ingen poäng dras. Den gamla klockan (⏱, `lib/tajweed/timing.ts`) är borttagen
  och med den avdraget på upp till tio poäng för "stressade" madd.
- Vokalerna på telefon skulle tas av samma modell om den slog dagens 34 av 56.
  Med appens kod blev det 19 (34 av klippen dömdes inte alls), så det byggdes inte.
- `public/sounds` hämtas per sura i stället för att gå genom webpack: 13 MB
  JSON gjorde att bygget tog slut på minnet på Mahads dator.
- Telefon: av tills det provats på en riktig (`?tajweed=on`). NEEDS-DECISION 12.

**Prövat i webbläsaren** (dator, WebGPU för de andra modellerna, WebAssembly för
örat): en elevs inspelning genom låtsasmikrofon gav precis de två anmärkningar
som experten märkt, munfasil och qalqalah, 1,1 s efter stopp.

## 2026-12-27 Tajweed: regeltabell i stället för regex

- Regexmotorn (`lib/tajweed/engine.ts`) hade tusentals fel, bland annat 144 falska sexräkningskrav (2:21:1). Den är borttagen; reglerna kommer ur `lib/quran/rules/` via `lib/tajweed/table.ts`, även för Al-Fatiha.
- Val: `madd_natural` färgas bara i Al-Fatiha (tabellen har den på 8 568 ord). `leen` och `izhar` finns inte i tabellen och är borttagna. `shaddah` läses ur texten som förut.
- Färgerna bor som variabler i `app/globals.css`. Förut rensades de flesta färgklasserna bort i bygget, eftersom `lib/` inte ligger i Tailwinds content.
- 2:181, 8:6 och 13:37 har annan ordindelning än Tanzil; tabellen var redan rätt och det är nu testat.

## 2026-12-27 — Runda 7: Heisenbergs villkor på vokalmodellen

Granskningen av PR #10 gav villkor. Varje fel återskapades med ett test som föll
innan det rättades.

- **En aldrig dömd bit såg ut som rätt uttalad.** Nådde vokalmodellen inte fram
  till en bit (60 s-taket vid stopp, misslyckad körning, krasch, dator utan
  WebGPU) visades vokalerna som rätt, och felet Whisper hade skrivit kastades.
  Boken (`FollowState.vowels`) skiljer nu på dömd, väntar och aldrig dömd. En
  aldrig dömd bit faller tillbaka till Whispers vokaler, som på telefon.
  Resultatet säger hur många ord som kontrollerades mot ljudet, mot det skrivna
  eller inte alls, och på vilken enhet. Motorn har fått ett eget test
  (`test/recite-engine.test.ts`: låtsasmikrofon, skriptade modeller), med kön
  och 60 s-taket.
- **`?vowels=on` gick förbi kraschskyddet** eftersom tillägget låg kvar i
  adressen och slog på modellen igen efter varje omladdning. Nu läses det en
  gång, tas bort med `replaceState`, och rår inte på kraschflaggan. "Try it
  again" gör det. Prövat i webbläsaren med mobil storlek: krasch → av → nytt
  `?vowels=on` → fortfarande av → "Try it again" → på.
- **Domen tog 133–208 ms per bit på huvudtråden** (Heisenbergs mätning): varje
  fråga räknade om hela biten. Nu sparas CTC-tabellen och ett byte läses ur den
  (`ctcLattice`), samma tal. En konstgjord bit på 15 s, i Node: median 156 → 25 ms,
  första gången 166 → 35. Testet kräver att domen kostar mindre än 20
  avläsningar; den gamla koden kostade 37.
- **Mätt om, genom hela appens motor.** Det gamla mätskriptet dömde hela filen
  mot versen, utan lyssningsmodell och följare, fast det sa "exactly as the
  app". Nu kör `scripts/eval/vowels.ts` appens egen `ReciteEngine` i Node.
  Skillnaderna som är kvar står överst i skriptet.
  - **Avsiktliga fel** (samma 56 klipp, talsyntes): skärmen visar **41 av 56**,
    inte 48. 48 är vad vokaldomaren hör för sig; i appen döms inget ord som
    lyssningsmodellen inte fick ihop (NEEDS-DECISION 10). Utan vokalmodellen,
    som på telefon: 34. Ett larm utöver felen: الصَّلَاةَ i 2:3, där talsyntesen
    säger "-tu".
  - **Röster modellen inte är tränad på.** "0 falsklarm på 14 mästare" var mätt
    på röster ur modellens träningsdata och sa därför lite. Ny mätning på de sex
    som träningsdatan håller utanför, från everyayah.com. Hafs: Warsh ligger i
    egna mappar där, och modellens avskrift har مَالِكِ (1:4) och وَلَا يَخَافُ
    (91:15) hos alla sex och كُفُوًا (112:4) hos fem (Mansooris 112:4 blev
    oläslig). Ingen människa har lyssnat igenom filerna.
    203 verser var (1, 2:1–10, 67, 91, 93–114), 163 minuter, 5 881 ord:

    | Röst | Delning i träningsdatan | Min | Ord mot ljudet | Falska vokallarm | Utan vokalmodellen |
    |---|---|---|---|---|---|
    | Mustafa Ismail | validering | 28,8 | 976 | 0 | 1 |
    | Yasser Ad-Dussary | validering | 20,4 | 974 | 1 | 0 |
    | Aziz Alili | validering | 20,0 | 999 | 0 | 0 |
    | Karim Mansoori | test | 46,1 | 959 | 1 | 0 |
    | Khalefa Al Tunaiji | test | 21,8 | 970 | 0 | 0 |
    | Mahmoud Ali Al Banna | test | 26,2 | 1 003 | 0 | 0 |
    | **Alla** | | 163,3 | 5 881 | **2** | 1 |

  - Tre av rösterna (validering) kan ha påverkat vilken version av modellen
    upphovsmannen valde, så de är inte helt orörda. De tre teströsterna är det.
  - **Alltså inte noll.** De två larmen är på rätt läsning: الشِّتَاءِ i 106:2
    (marginal 8,3; modellen hörde "الشِّتَابَ مَاءِ") och الْأَفْئِدَةِ i 104:7 (5,0,
    precis över tröskeln). Ytterligare en marginal låg över 5 (11,7, 2:8, ett
    ord kapat av 15 s-taket) men visades inte, eftersom nästa bit hörde ordet
    rätt. På rätt läsning gav telefonens sätt 1 larm, datorns 2: vinsten med
    vokalmodellen är fler fångade fel (41 mot 34), och hos vanliga läsare också
    färre larm (se nedan).
  - Samma läsningar, bokstäver: 11 ord falskt "fel ord", 2 falskt överhoppade,
    45 "kunde inte höra". Det är lyssningsmodellen, inte vokalerna, och större
    än vokallarmen.
  - Träningsrösterna genom samma motor, som jämförelse (15 röster, Al-Fatiha och
    Al-Ikhlas, 628 ord): 0 larm, utan vokalmodellen 1. Eko, brus och telefonljud
    är inte omkörda genom motorn; talen i runda 6 är vokaldomarens för sig.
  - **Första körningen, med det gamla sättet att para ihop** (bit mot hela
    versen), gav 2 larm på de första 260 filerna: 2:255 och 112:1. Båda kom av
    att biten parades med ord den inte hörde till. Med appens placering är båda
    borta. Därför byggdes skriptet om, inte för att tröskeln skulle passa.
    Tröskeln (5) är orörd.
  - **I webbläsaren, WebGPU, låtsasmikrofon:** al-Banna (oprövad röst) läser
    Al-Fatiha: inget fel ord, 2 av 29 "kunde inte höra", svar 0,2 s efter stopp.
    Samma fil med tungt belastad dator: 8 av 29 "kunde inte höra" och över en
    minuts väntan. I Node: 0 av 29. Webbläsaren hör alltså något sämre än
    mätningen ovan. Tre klipp med vokalfel: två fångade, det tredje blev "kunde
    inte höra".
  - **Vanliga läsare, klart sämre än mästarna.** Samma motor, samma skript:

    | Ljud | Ord | Larm dator | Larm som telefon |
    |---|---|---|---|
    | `sobolev210/quran-recitation-errors`, 405 klipp där lyssnaren inte märkt något fel | 2 430 | **11** (0,45 %) | 42 |
    | alla 451 klippen, 46,8 min | 2 706 | 11 | 48 |
    | QDAT, 159 elever, slutet av 5:109 | 1 159 | 3 | 10 |

    Lyssnaren märkte nästan aldrig vokaler, så några av de 11 kan vara riktiga
    fel. Ingen har lyssnat om. Talet fanns i labbet när texten "inte mätt på
    elever" skrevs, och det borde ha stått här då. Naadir hittade det.
    Alla 11 har marginal mellan 5,1 och 11,0. Med gräns 8 i stället för 5 hade
    2 varit kvar, och 37 av 56 avsiktliga fel fångats i stället för 41. Det är
    räknat i efterhand på samma ljud, så det måste mätas på annat ljud innan
    gränsen flyttas.
  - **Inte mätt:** barn och Mahads egna inspelningar (mappen
    `~/Desktop/dugsi-prov` finns inte), märkta vokalfel av riktiga människor,
    en människa som läser för appen i ett rum, telefon, och större skala på WebGPU.
    everyayah saknar 31 filer för Mustafa Ismail.
- **Texterna sanna igen.** README, /about och kodkommentarer sa mer än som var
  belagt ("without guessing", "0 falsklarm", "SHA-256 kontrollerad"). Talen bor
  nu i `lib/listen/vowel-measured.ts` och `test/claims.test.ts` håller README och
  /about till dem. Webbläsarläget (talar webbläsarens taltjänst kontrolleras inga
  vokaler) sägs på skärmen. Tanzils notis följer med texten
  (`lib/quran/ctc/NOTICE.txt`) och /about.
- **Licensen ändrades** av modellens upphovsman den 10 december: NEEDS-DECISION 9.

## 2026-12-27 Dua: tre ord som såg lika ut utan prickar (efter CLEAN på 66e10e7)

Naadirs femte runda dömde `66e10e7` CLEAN med tre sökfel kvar. De rättas här, på
en egen gren, så att den granskade commiten står kvar orörd.

- `klär` blev samma ord som `klar`, och `dör` samma som `dörr` och `door`, när
  prickar och dubbla bokstäver tas bort. Båda skrivs nu om innan ordet viks
  ihop (som `ånger` förut), och `klar` betyder "efter".
- `bil` är tillbaka på resan, `raining` på regnet, `get up` är att vakna,
  `ملابس` också nya kläder, `الدخلة` bröllopsnatten.
- Nytt test: ett sökord som viks ihop till ett ord i ett annat kapitel fäller
  testet tills någon har tittat på det. 672 av granskarnas frågor är låsta
  (förut 438). På hans 894 frågor (gamla, nya och 380 han inte ställt förut)
  svarar ingen sämre än på 29aefe7. På de 380 helt nya kommer rätt dua först i
  234, alltså ungefär sex av tio: det är det ärliga måttet på nya frågor.

## 2026-12-27 Dua: Naadirs tre sista sökfel (efter CLEAN)

Runda 3 gav CLEAN på 29aefe7 med tre fel kvar, alla i sökningens ordning.
- **"Komma hem"** gav resduan först. "Hem" är nu både en plats och en riktning,
  så "komma hem" ger duan när man går in hemma och "resa hem" resduan.
- **"Going" och "someone"** räknades som sakord. "Going to sleep" gav duan när
  man går hemifrån.
- **Riktningar som saknades:** efter toaletten, efter ruku, ta av kläder.
  Ett kapitel kan nu ha en andra riktning, som väger mindre än den första.
- Arabiska sökningar fylls på medan sista ordet skrivs. Nya sökord: rädd på
  engelska, begrava, bröllopsnatten, ramadan, nikah, mardröm på arabiska.
  Borttagna: gravid (duan gäller ett fött barn), kyrkogård på begravningsbönen.
- **Första försöket (901b9ba) dömdes NOT CLEAN:** nya sökord slog ut frågor som
  fungerade. "Travel" gav hemresan, `ليلة القدر` bröllopsnatten, "get in the car"
  att komma till en stad, "start eating" bönens inledning, `خلع الملابس` inget.
- En riktning räknas nu bara när kapitlet självt är nämnt, inte när ordet bara
  står i duans text. "Start" och "börja" är riktningen före, inte sökord.
- **Lärdom:** ett nytt sökord kan slå ut en gammal fråga utan att ett test märker
  det. Naadirs frågor som svarar rätt är nu ett test (`dua-questions.json`).
- Hans 514 frågor: rätt dua först i 438, mot 336 i 29aefe7 och 423 i 901b9ba.

## 2026-12-27 Dua: Naadirs villkor (runda 3)

Runda 2 gav NOT CLEAN, fem fel: fyra i sökningen, ett i spelaren. Texten höll.
- **Sökningen omskriven.** Arabiska rangordnas nu som latinska bokstäver, med
  samma lösare sökning på hela meningar. Riktningen styr ordningen: efter eller
  före, in eller ut, mellan. Förut var de fyllnadsord, så "efter bönen" gav duan
  som inleder bönen.
- **Koranens stavning:** ord jämförs utan alif, hamza och dubbla bokstäver, så
  `السماوات` hittar `ٱلسَّمَٰوَٰتِ` och `ربنا آتنا` hittar `رَبَّنَآ ءَاتِنَا`.
- **Bokens 132 arabiska rubriker** ligger i `scripts/dua/titles-ar.mjs` och är
  sökord. 130 ger sitt eget kapitel först (38 förut). De två andra, 4 och 101,
  har samma ord som 3 och 100.
- **Testerna kräver rätt dua först**, inte bara en träff: 112 frågor på tre
  språk, alla rubriker, och skräpord som ska ge noll.
- **Spelaren:** stängkrysset står bredvid namnet och knapparna har en egen rad.
  Två rader på 320 till 414 px, en rad från 640.
- Ord boken saknar ger noll med flit: tålamod, skilsmässa, laylatul qadr, spegel.

## 2026-12-27 Dua: Naadirs villkor (runda 2)

Domen var NOT CLEAN, sju fel. Mitt påstående i runda 1 att varje vokal var
prövad stämde inte: jämförelsen hoppade över de 38 vägledningarna och bortsåg
från sukun.
- **Kontrollerna lagade före texten.** `check-vowels.mjs` tar med vägledningar
  och sukun (4 011 av 4 474 ord återfinns). Nya tester: lösa tecken även i poster
  som pekar på koranen, sukun före artikeln, `للَّهِ` utan i, öppna ay och aw,
  ord helt utan vokaler, och bokstäver i translitterationen som arabiskan saknar
  (även l, n, h, t, som det gamla testet lät passera).
- **Texten:** 130, 214, 238, 208, 110, 1, 2, 162, 206, 63, 133, 115, 239 och
  tolv öppna ay/aw. Nu 87 vokalrättningar och 13 i translitterationen.
- **Himlen:** solen och månen har ett eget fält, under texten på telefon och
  bredvid på bred skärm, med landet framför. Mätt varje halvtimme tre dagar om
  året, 320 till 2560 px, på start och bön: 1 152 lägen, noll träffar på text.
- **Sökningen:** fyllnadsord räknas bort även på arabiska, sammansättningar
  ("morgonadhkar"), böjningar ("nyser") och hela meningar ("kan inte sova") går,
  och kapitlen har arabiska sökord. Test med drygt hundra vardagsfrågor på tre
  språk.
- **Kvar, äldre än denna gren:** svag kontrast i diagrammen på /progress, och
  React-fel 418/423 vid omladdning av startsidan (finns i dagens produktion).

## 2026-12-27 Dua: Heisenbergs villkor (runda 1)

Domen var NOT CLEAN: källan (hisnmuslim.com) har vokalfel som jag inte sett.
- **Vokalerna prövade på tre sätt** (inte alla, se runda 2): mot källans egen translitteration, mot
  samma ord i Koranen, och mot samma ord mellan samma grannord i sju
  hadithsamlingar (3 584 av 3 960 ord återfanns). 79 vokalrättningar och 12 i
  translitterationen ligger i `scripts/dua/corrections.mjs`, var och en med
  källa. Listan för en kunnig person: `docs/dua-corrections.md`. Kvar i
  jämförelsen är bara andra pronomen i andra återberättelser.
- **Val:** 85 läses `وَشِرْكِهِ` (Abu Dawud 5067, källans egen latin och
  engelska, samma som 109; Tirmidhi 3529 har `وَشَرَكِهِ`). 144 läses
  `قَدَرُ اللَّهِ` (Muslim 6774; en annan känd läsning är `قَدَّرَ اللَّهُ`).
- **Nytt test** fångar dubbla vokaler, tecken på fel bokstav och ord utan
  vokaler. Det hittade direkt ett fel till (`لي` i 3).
- Spelaren släpper hörlursknapparna när den stängs, säger när ljudet laddas och
  ger upp efter 20 s. Sökningen förstår tiderna ("dua efter duhur",
  "أذكار الصباح") och fler stavningar. Nätter då klockan ställs om tappar ingen
  dag. "The time has changed" visas även från startsidans länk. Koranverser har
  en rad per vers i översättningen. Kontrast, tryckytor, 320 px och liggande
  telefon rättade.
- **Inte prövat:** riktig iPhone. Ingen människa har bekräftat arabiskan.

## 2026-12-27 — Alla duor, och hela appens form

**Byggt.** Sidan Dua med alla 267 ur Hisn al-Muslim, tidsstyrning ur
bönetiderna, filter, sökning, spelare, räknare och sparade. Ny startsida,
bönesida och navigering; sidorna fyller skärmen.

**Beslut.**
- Källan har fel. Över 30 är rättade för hand, var och en motiverad: ord som
  saknades i translitterationen (32, 107, 112, 152, 175), trasiga vokaltecken
  (19, 165, 263), fel ord på engelska (86). Ett test jämför konsonanterna i
  varje translitteration med arabiskan.
- Efter Isha kommer bönens duor först i 1,5 timme, sedan sömnens. En timme före
  Fajr visas vakna-duorna. Gränserna är mina, konstanter i `now.ts`.
- Sex duor har egna kvällsord. Bara 77 och 78 finns inspelade med dem; för
  80, 81, 89 och 90 läser inspelningen morgonens ord, och det står på kortet.
- Inspelningarna är kontrollerade mot texten genom taligenkänning, alla 267.

**Hittat, inte rört.** Appens egen translitteration av 114:6 har "wa alnnasm"
i stället för "wa alnnas". Texten är låst med hash; duan visar rätt.

**Äldre fel, rättat.** Amiri laddades aldrig: `globals.css` satte samma
variabelnamn som next/font och skrev över det, så telefonens eget typsnitt
ritade arabiskan (och satte fel tecken på "Allah"). Variabeln heter nu
`--font-amiri`.

**Känt.** Repot saknar lintkonfiguration, `npm run lint` frågar efter en.

## 2026-10-27 — Runda 6: en andra modell dömer vokalerna efter ljudet (dator)

Mahad: "inte helt godkänt … allt en person läser ska systemet känna av". Den
gamla vokaldomen jämför vokaler som Whisper skrev, och Whisper drar det den
hör mot texten (tränad bara på rätt läsning): 27 av 49 avsiktliga fel.

- **Prövat först:** tvingad vokalpoäng med Whisper själv (sannolikheten för
  textens vokaler mot en ändrad vokal, givet ljudet): 29 av 49, samma
  systematiska falsklarm (Qahtani الرَّحْمَنُ). Ingen verklig vinst.
- **Valt:** en CTC-modell utan språkmodell,
  `rabah2026/wav2vec2-large-xlsr-53-arabic-quran-v_final` (Apache-2.0), som
  skriver alla vokaltecken. Den skeppas som 4-bitarsexporten
  `mostafanewir70/quran-recitation-ctc-onnx` (241 MB, fast revision;
  *rättat i runda 7:* SHA-256 kontrolleras av mätskriptet, inte i
  webbläsaren). Domen är aritmetik i `lib/follow/vowel-judge.ts`:
  marginal = hur mycket bättre ljudet passar ordet med en annan vokal; > 5 är
  fel vokal. Python-mätningen och TypeScript ger samma tal (facittest).
- **Fem fällor som mättes fram och stängdes:**
  1. Fel facittext (basmala med fast shejken inte läste den) gav marginaler
     8–12 på ord som aldrig sades. → Domen sker i det hördas sammanhang: målet
     är de hörda orden, där hörda ord som är textord skrivs som texten har dem.
     Med medvetet fel facittext (isti'adha + basmala alltid): 0 larm.
  2. Modellen skriver shadda före vokalen; omvänd ordning sänkte träffarna
     (الشَّمْسُ 1,7 → 11,9 med rätt ordning).
  3. Krav på exakt lika bokstäver tappade 13 riktiga fel (ett vokalfel ändrar
     stavningen: فِيهَ hörs فِيهَا). → Likhet ≥ 0,7 (0,75 tappade tre, 0,6 parade
     ett ekande "أو" med أعوذ, marginal 4,5).
  4. Två ord som modellen skrev ihop ("نَسْتَعِياهْدِنَا") parades med det första;
     det andra ordets ljud fick ordslutet att se fel ut (10,9 på Alafasy). → Ett
     hört ord som är två textord ihop paras inte.
  5. Kort stopp vid versslut: "i" i nästa verss "ihdinā" togs för ordslutet i
     نَسْتَعِينُ (7,3 på Fares Abbad). → Ett verss sista ordslut döms aldrig, som
     i `harakat.ts`.
- **Mätt** (`scripts/eval/vowels.ts`, 4-bitarsmodellen genom transformers.js +
  appens domare; *rättat i runda 7:* inte hela appen, utan vokaldomaren för sig
  på hela filen, och de 14 mästarna är röster modellen är tränad på):
  - 56 avsiktliga fel (Majed, inne i ord och i ordslut, Al-Fatiha, Al-Ikhlas,
    Al-Falaq, An-Nas, Al-Asr, Al-Kawthar, Al-Baqarah 2–5): **48 fångade**
    (86 %). Missarna: två ord som modellen skrev ihop med nästa (då döms de
    inte), ett ord med för olik stavning, resten där modellen hörde textens
    vokal (talsyntesen kan ha sagt rätt). Den gamla domen på första 49-satsen:
    27. Två larm, båda "الصَّلَاةَ" i 2:3: talsyntesen säger "-tu" (åtta mästare
    som läser 2:3 ger 0 larm, 64 ord).
  - 14 mästare, Al-Fatiha och Al-Ikhlas: **0 larm på 547 bedömda ord.**
  - Eko, brus och telefon (fem mästare): **0 larm på 555 ord.**
  - Minshawy "Teacher" (barn upprepar efter läraren): 1 larm på 36 ord, på
    upprepningen av يَلِدْ. Redovisas för sig, ingen ren läsning.
  - I appen (webbläsaren, låtsasmikrofon): Al-Fatiha med tre vokalfel → alla
    tre fångade ("wrong vowel: you said الْحَمْدَ"); mästarens rätta Al-Fatiha
    → 100, 29 av 29. Varje bit döms 1–4 s efter att lyssningsmodellen placerat
    den.
- **Hamza:** Mahads eget fel i إِلَيْكَ fångas i alla tolkningar: إِلُيْكَ (6,9),
  أُلَيْكَ (9,4), أَلَيْكَ (10,9); "wa-'adhā" för وَإِذَا (13). Rätt läsning av
  samma vers: marginaler kring −12.
- **Fart:** 0,1–0,16 s arbete per sekund ljud på processorn (Node). Motorn
  dömer varje placerad bit när lyssningsmodellen är ledig; vid stopp väntar
  den in resten (högst 60 s).
- **I appen:** finns vokalmodellens bok i följarens tillstånd dömer bara den
  vokaler; Whispers vokalgissningar används inte. Den laddas på dator när läs-
  vyn visas; statusraden i den hopfällda panelen säger hur långt den kommit.
  Telefon: se NEEDS-DECISION 8.
- **Texten:** varje Uthmani-ord i modellens stavning (`lib/quran/ctc/*.json`,
  byggd av `scripts/build-ctc-text.ts` ur modellens egen quran_text.txt). 77 429
  ord parade; 371 Uthmani-ord är två eller tre modellord (يَٰقَوۡمِ = يَا قَوْمِ).
  En billig sammanslagning parade en gång إِلَّا med اللَّائِي (58:2); nu kostar
  sammanslagning mer än ett ords skillnad. Testet går igenom alla ord.
- **Lärdom:** datorn startades om mitt i och /tmp tömdes (modeller, ljud,
  skript). Mätverktygen ligger nu i repot (`scripts/eval/vowels.ts`,
  `scripts/eval/make-vowel-corpus.ts`) och data i `.eval/` (ignoreras av git).

## 2026-10-26 — Mahads test 3: vokalfel och mikrofonpanelen

Mahad läste med flit fel vokal (damma för kasra) och Dugsi sa rätt; "om den
inte kan fånga upp såna misstag så är hela appen helt misslyckad". Och
mikrofonpanelen täckte texten.

- **Mätt först:** modellen skriver vokalerna som sägs. Alla 12 avsiktliga fel i
  ett första prov kom med i texten (الْحَمْدَ, رَبُ, مَالِكُ, نَعْبَدُ, إِلُوَّكَ …).
  Dugsi jämförde bara bokstäver, så vokalerna kastades. Felet var vårt.
- **`lib/follow/harakat.ts`:** kort vokal mot annan kort vokal på samma konsonant,
  bara där modellen skrivit ett tecken. Aldrig shadda eller sukun (modellen
  tappar shadda på rätt läsning), aldrig ordslut före en paus (waqf), aldrig
  vokalen före en lång vokal (där gör modellen egna fel: Sudais "اهْدِنُوا").
  و och ي räknas som samma plats (ي efter fel vokal låter و).
- **Domen:** ett ord med rätt bokstäver men fel vokal blir gult ("wrong vowel:
  you said مَالِكُ (damma, the text has kasra)"), med Correct/You bredvid.
- **Mätt:** 49 avsiktliga vokalfel (Majed, `corpus/vowel`): 11/25 inne i ord och
  16/24 i ordslut fångas, 0 falska i samma läsningar. Missarna är ord som
  modellen stavat med andra bokstäver (då jämförs inte vokalerna). Falska
  vokalfel på rätt läsning har egna tak per korpus; bokstavstaken är
  oförändrade. I webbläsaren: Al-Fatiha med tre vokalfel → två fångade.
- **Två avkodningar** (med och utan 0,25 s tystnad före) prövades för att sila
  bort modellens egna vokalfel: de är systematiska (kommer i båda), så det
  hjälper inte.
- **Panelen:** en liten flytande pill (mikrofon/stopp, tid, "mer"); dölj ord, live-
  raden och vad som lyssnar öppnas på begäran. Texten är fri under läsning.

## 2026-10-26 — Mahads test 2: krasch på iPhone, rösten "hörs inte", mjukt grönt

Mahad: sidan laddas om på iPhone (Chrome) när han väljer sura; på datorn
verkar rösten inte läsas av; han vill att det gröna följer honom mjukt, gult
vid fel, grått vid överhoppat.

- **iPhone:** att sidan laddas om är iOS som dödar fliken för minne (alla
  webbläsare där delar Safaris motor och tak). Modellen låg kvar i minnet
  resten av besöket så fort Recitera visats. Nu på iPhone/iPad: laddas först
  vid tryck på mikrofonen, släpps (`asr.unload`, workern avslutas) när
  reciteringen stängs (annan sura, Lyssna, annan sida). Inte provat på en
  riktig iPhone.
- **Datorn:** produktionen fungerar med falsk mikrofon (Husary 112: 15/15).
  Två saker gjorde att det kändes dött: (1) ingenting syntes förrän en paus,
  för förhandsavkodningen startade först efter första biten; nu från början
  på grafikkort, var 0,9 s från 1,4 s öppen bit. (2) Kraschskyddet kunde
  stänga av modellen en vecka på en dator efter en omladdning under laddning
  (falsk krasch, hände i webbläsarpanelen). Nu gäller skyddet bara
  telefoner/surfplattor (test).
- **Mjukt flöde:** ord du passerat men som inte bedömts än lyser mjukt grönt
  ("reading"), ett ord i taget (70 ms steg), och sätter sig sedan: grönt rätt,
  gult fel, grått överhoppat, blekt ohört. Ringen runt mikrofonen följer
  rösten, så man ser att man hörs. Resultatrutor, räknare, inställningstext
  och README säger gult för fel.

## 2026-10-25 — Mahads test: hör ditt eget fel bredvid facit

Mahad provade och ville kunna välja exakt var det blev fel och höra just det:
facit och, bredvid, sitt eget fel som han läste det. Förut sparades bara den
senaste inspelningen per sura, så Fel-fliken kunde inte spela felet (bara
shejken), och en senare rätt läsning hade skrivit över det.

- `lib/recordings.ts`: varje recitation sparas som ett eget försök (IndexedDB
  v2, nyckel "sura:tid"), högst 30 försök och 80 MB, äldst först bort. Gamla
  inspelningar flyttas med vid uppgraderingen (provat i webbläsaren).
- Sessionen sparar vilket försök den hör till (`take`, bara lokalt, skickas
  inte till molnet).
- `HearChips` (MistakeReview.tsx): **Correct** (shejken säger just ordet, eller
  versen utan ordtider) och **You** (din röst vid ordet, i försöket där felet
  gjordes) sida vid sida, sedan **Verse**. Används i resultatpanelen och i
  Fel-fliken.
- Provat: "You" i Fel-fliken spelar 0,85–2,1 s av ett försök där ordet låg på
  1,0–1,8 s.

Krasch vid surabyte: går inte att framkalla i Chrome på datorn (Lyssna,
Recitera, under uppspelning, snabba byten, från sen vers till kort sura: 0
fel). Väntar på Mahads uppgifter om enhet och hur det ser ut.

## 2026-10-25 — Naadirs fjärde NOT CLEAN: röst som segmenteraren inte tog

Ny osedd uppsättning: 16 mästare under en annan läsares sorl (−12 dB), brunt
brus, tyst röst och rumsklang, samt 24 riktiga överhopp skurna ur mästarnas
rena inspelningar. Blockerande: när segmenteraren inte gör någon bit av rösten
(sorl, tyst insats) döms orden överhoppade (Sudais 1:5 och 1:6:1).

Regel: tystnaden mellan två bitar, utöver läsarens vanliga paus (medianen),
som rymmer minst halva de saknade ordens tid i läsarens takt gör glappet
ohört. Mätt på segmenterarens röstkarta, inte modellens ordtider (som går in i
varandra mellan bitar). Falska fall: 70–137 % av ordens tid. Riktiga överhopp:
högst 5 %.

| Mått | `281a3ec` | nu |
|---|---|---|
| 16 mästare i sorl/brus/tyst/rum: falska fel / överhopp | 3 / 7 | **3 / 0** |
| 24 skurna överhopp: versord / ord fångade, falska | 9/10 · 10/20, 1 | **9/10 · 10/20, 1** |
| övriga tal (alla korpusar, svep, recall) | – | oförändrade |

Testet för 55:64 ändrat: klicket låg i en tystnad lika lång som versen, vilket
nu läses som röst segmenteraren inte tog. Klicket ligger nu i en vanlig paus
(versen överhoppad, ska dömas överhoppad), och ett nytt fall visar en tystnad
lika lång som versen (ohört).

Öppet, inte blockerande: takt-regeln läser tajwid-förlängning som ohörd röst i
Naadirs syntetiska prov (långa överhoppade ord fångas 140/200, mål 190).
En fast andel av bitens tid som tolerans räcker inte (35 % klarar målet men ger
falska överhopp tillbaka redan vid 25 %). Nästa försök: tolerans efter läsarens
egen spridning i takt.

## 2026-10-25 — Naadirs tredje NOT CLEAN: färsk data jag inte sett

Naadir byggde ny data som reglerna inte trimmats mot: 18 försämrade
mästarläsningar (eko, brus, rum, 32 kbit/s), 40 Majed-läsningar på 20 andra
suror, 10 ord för ord, 17 ord för ord med en vers överhoppad, 28 felläsningar
av nya slag. Ett blockerande fel: ord som modellen tappar ur hörd röst döms
överhoppade (Qahtani i rum, Sudais i brus, Qahtani med eko, Alafasy på 32 kbit/s).
Whisper sprider sina ordtider över ett tappat ord, så det syns aldrig som en
lucka i tiden. Datan ligger nu i `test/fixtures/recite/corpus/` (fem nya mappar)
med tak i `test/corpus.verdict.test.ts`.

Tre nya belägg för ohörd röst (`runVerdict` i verdict.ts), var och en med test,
motprov och sabotageprov:

- **Läsarens egen takt:** sekunder röst per textbokstav, medianen över bitarna.
  En bit som håller mer röst än dess ord tar (minst halva det saknade ordens
  tid) kan ha hållit dem. Det fångar eko, rum och dålig linje.
- **Ett kort ord (högst tre bokstäver) som saknas intill ett otydligt hört ord:**
  modellen har dragit ihop dem ("معقد" för "مَا قَدَّمَتْ"). Bara ett kort ord:
  ett förvanskat ord rymmer inte ett långt ord eller en vers. Det bredare
  kravet (otydlig granne vid alla glapp) gav recall 50 → 21 och förkastades.
- **Ord på högst två bokstäver som saknas inne i en bit:** de smälter ihop med
  nästa i tal ("fil-arḍ").

| Mått (Naadirs kommandon) | `2da2aaf` | `3b3abd5` | nu |
|---|---|---|---|
| 18 försämrade mästare: falska fel / överhopp | 3 / 10 | 2 / 11 | **2 / 0** |
| 40 färska Majed: falska fel / överhopp | 38 / 33 | 20 / 17 | **20 / 0** |
| 10 färska ord för ord: falska | 0 | 0 | **0** |
| 17 färska ord för ord med överhopp: fångade av 73 / falska intill | 38 / 6 | 50 / 6 | **50 / 6** |
| 28 färska felläsningar: fångade / falska på andra ord | 5 / 7 | 10 / 4 | **12 / 3** |
| ord för ord med brus: falska överhopp / fångade av 122 | 11 / 27 | 0 / 98 | **0 / 98** |
| gamla korpusarna: mästare, Majed falska överhopp | 0, 26 | 0, 6 | **0, 0** |
| gamla överhoppskorpusen: fångade / falska utanför | 117 / 58 | 114 / 16 | **114 / 9** |

Ett test ändrat, med skäl: i tts-fatiha-wrong-word sade rösten "رب الناس" och
modellen skrev "ربياس". Testet godtog förut "överhoppat" för 1:2:4, men det var
en falsk dom, eftersom biten håller rösten för det utbytta ordet. Nu kräver
testet "fel" eller "kunde inte höra", och aldrig "överhoppat".

Artikelregeln gäller nu också efter و، ف، ب، ك، ل (وال، فال، بال، كال، لل),
med minst tre bokstäver efter. "والقمر" för "والشمس" blir fel, men "والاد" för
"والأرض" förblir modellens stavning. "Nästan rätt" för sådana byten: وال 19 % → 1,2 %,
بال 20 % → 1,0 %, فال 25 % → 2,5 %, لل 16 % → 3,1 % (Naadirs mål var 2 %. Kvar är
närbesläktade former som للذكر/للذكرين). Inga nya falska fel.

## 2026-10-25 — Naadirs andra NOT CLEAN: riktig modellutdata

Naadir körde modellen på 145 nya inspelningar (17 mästare, 54 rätta läsningar
med Majed-rösten, 24 med en överhoppad vers, 50 med ett utbytt ord) och fann att
förra rundans regler anklagade rätt läsning oftare: BOB:s svep körs med perfekt
text, där reglerna aldrig biter. Korpusarna ligger nu i
`test/fixtures/recite/corpus/` med `test/corpus.verdict.test.ts`, som räknar
falska anklagelser mot ett tak. Grönt kan inte längre betyda att mästare anklagas.

| Mått (Naadirs kommandon) | före rundan `2da2aaf` | `f4e54c3` | nu |
|---|---|---|---|
| 17 mästare: falska fel / falska överhopp | 4 / 0 | 8 / 0 | **1 / 0** |
| 54 rätta läsningar: falska fel / falska överhopp | 33 / 26 | 44 / 30 | **7 / 6** |
| 24 med vers överhoppad: falska anklagelser utanför versen | 58 | 71 | **16** |
| samma: överhoppade ord fångade (av 131) | 117 | 117 | 114 |
| 50 med ett ord utbytt: fångade / falska anklagelser | 17 / 23 | 48 / 22 | **48 / 2** |
| ljudlik bokstav lyfter ord från nästan rätt till rätt | 0 | 4 734 ordformer | **0** |
| Al-Fatiha med الرهمن ×4: poäng mot perfekt 90 | 76 | 90 | **88**, fyra nästan rätt |
| ord för ord, svep 112/101/77/36: falska överhopp | 4 | 13 | **0** |
| ord för ord, Ya-Sin 1–60 utan 36:12: falska / fångade | 81 / 0 av 14 | 82 | **0 / 14 av 14** |
| kantpar vid misslyckad bit, webbläsare, ohörd bit | ohörda | fel | **ohörda** |
| /quran första laddning | 254 kB | 254 kB | **233 kB** |

Reglerna, var och en med test och sabotageprov (elva sabotage, alla fälls):

- **"Fel" kräver att ett annat ord ur Koranen hördes** (`lib/follow/lexicon.ts`).
  Förvanskningar som "ولغر", "العمسان", "معصره" blir ohörda. Uppslaget är exakt
  på en stavningsnyckel (ordet utan alif och hamza) ur både Uthmani och modern
  stavning. Beslut: exakt nyckel. Förkastat: likhet mot ordlistan (gav
  "ولغر"≈"الغار", "سمت"≈"سموت"). Ett ord som modellen delat i två bedöms hopslaget.
  En stump på högst halva ordets längd ("لت" för "ليلة") är aldrig "fel".
- **Kantregeln:** ett fel ord vid en bits kant döms bara vid versens början
  eller slut, med grannbiten ren och utan klipp. Kostnad: ett fel ord just före
  en andningspaus mitt i en vers blir ohört.
- **Kantparen** följer samma skydd som resten av domen: modellens ordtider
  (inte webbläsarens), bitarna intill varandra, ingen bit emellan, inget klipp,
  pausen vid en versgräns.
- **Ljudlika bokstäver** ger högst "nästan rätt", aldrig "rätt". Se NEEDS-DECISION 3.
- **Artikeln:** ingen jämförelse utan artikel i likheten (gav falska fel på
  modellens stavning). Den delade artikeln räknas bort bara när det hörda är
  ett annat Koranord ("الواحد" för "الصمد"). Solbokstavsregeln kräver att resten
  är ett ord ("الله" är inte "ال" + "له").
- **Fortsätt-regeln** gäller bara när läsaren har börjat, bara bitar om minst två
  ord, bara ett-till-ett vid markören, och aldrig så att ett ord i biten hoppas
  över. Efter regeln nedan gör villkoret för första biten ingen mätbar skillnad.
  Det behålls enligt Naadirs krav och är testat direkt.
- **En dubbelplacering vittnar inte om överhopp:** en bit vars ord en annan bit
  också täcker (två ord eller mer, minst halva biten) gör glappet bredvid ohört
  (95:6, där modellen skrev versens slut för dess början).
- **En kort bit långt bort hålls kvar i stället för att kastas.** Om nästa bit
  fortsätter precis där, står båda (`held`/`confirmsHeld` i follower.ts). Fanns
  före rundan: ord för ord efter en överhoppad vers tappade följaren bort sig
  för resten av suran.
- **Recitera laddas vid behov** (`next/dynamic`), så att ordlistan (36 kB
  komprimerad) inte tynger läsning och lyssning.

Kända gränser, låsta med test: Qahtani 1,12× 1:2:2 ("الحمل لا يرب" för
"الحمد لله رب", ett riktigt ord för ett riktigt ord) och tts-fatiha 1:6:2
("اسرق", som är ett Koranord). Fler ord blir ohörda hos Majed (26→59). Det är
priset för att inte anklaga.

## 2026-10-25 — Naadirs NOT CLEAN: villkor 1–4 och efterpunkterna

Naadir dömde NOT CLEAN med fyra villkor. Vart och ett är rättat och bevisat:

1. **En härledning av ordstatus.** `judgeWords` i `lib/follow/verdict.ts` ger
   status för varje ord; live-markeringen (`liveMarks`) och domen använder samma
   funktion. Bevis: Naadirs livediff ger 0 avvikelser över 17 inspelningar (12
   fixturer och hans 5 TTS-prov).
2. **Fel ord vid aya-kanten fångas, utan att en rätt läsning anklagas.**
   Al-Asr 3:9 (بالحق), Al-Baqarah 5:8 (الخسرون) och Al-Ikhlas 2:2 (الوحد) blir
   fel med hört ord. Samma röst som läser rätt får inga fel, och felläsningen
   får alltid lägre poäng (89 mot 95, 93 mot 96). Proven ligger nu som fixturer
   (`tts-asr*`, `tts-ikhlas*`, `tts-baqarah-khasirun`) med tester. Tre regler:
   - Likhet: en artikel som båda orden har räknas inte ("الواحد" och "الصمد" är
     inte 60 % lika), artikeln före en solbokstav är tyst ("سمد" för "الصمد"), och
     ljudlika bokstäver (ص/س, د/ت, ط/ت, ض/د, ذ/ز/ظ, ق/ك, ح/ه) kostar halvt.
   - Att lämna läsarens plats (bakåt eller förbi ord) kräver två klart hörda ord.
     Annars, när bitens första ord är textens nästa ord, fortsätter läsaren där.
   - "Nästan rätt" ger delpoäng lika med likheten, och 100 kräver att varje ord
     satt. Beslut: likheten som delpoäng. Alternativ: halv poäng (gav 93 mot 93
     i Al-Ikhlas-paret), eller räkna nästan rätt som rätt (döljer slarv).
     Sammanfattningen säger nu "N words nearly right".
3. **`stop` läser aktuell `wordOffset`** (beroendet tillagt). Bevis:
   eslint-plugin-react-hooks 5.1 (körd utanför repot) ger 0 fynd om beroenden i
   allt grenen ändrat. Två äldre fynd ligger i filer som är oförändrade mot main.
4. **Facit för aya-tiderna:** `test/surah-timing.test.ts` mot sparade svar från
   mp3quran (Alafasy 112 och 1, Hudhaify 112 numrerad 0..3 underkänns), plus
   0..6-skiftet i Al-Fatiha, fallande och nollånga tider. Sabotageprov: tre
   avsiktliga fel i tolkningen fälls var för sig. `test/policy.test.ts` för
   sammanslagningsregeln. ARCHITECTURE.md säger nu exakt vilka tester som finns.

Efterpunkterna:

- En bit som modellen skrev tom för, med minst 0,3 s röst, gör glappet ohört i
  stället för överhoppat (55:64 مدهامتان, ett ord). Utan röst är det fortfarande
  överhoppat.
- Avkodningskön trimmas bara medan modellen laddas ner. Förut kunde en långsam
  telefon tappa bitar mitt i, och orden i dem blev överhoppade.
- Spelaren efter nätfel: stannar, visar spela, och ett tryck laddar om (bevisat i
  ljudattrappen: förut visade knappen paus och ett tryck pausade bara).
- iPhone utan WebGPU får en sann text i stället för "modellen är avstängd i
  Options".

Känt och oförändrat (mätt mot läget före): Al-Baqarah 1–120 i andetag om 3 ord
lämnar 151 överhoppade ord ofångade (de blir ohörda, aldrig fel). "يجادلون" för
"يخادعون" blir nästan rätt, inte fel. Heisenbergs fall H gäller den gamla
motorn som tappade misslyckade bitar; i dag blir de ohörda.

## 2026-10-25 — Bygget, skiva för skiva

- S1 `92574a6` följaren, S2–S3 `f0bcea7` modellen live, S4–S5 `3f05f85` lyssning
  utan glapp, S6 `f9c696a` svaga ställen, docs `2a72d8f`.
- Beslut: helsura-läget är förval för de 33 shejker som har tidsatt helsura hos
  mp3quran. Det kostar ord-för-ord-markering under lyssning för Alafasy, Husary
  (muallim), Shuraim och Minshawi (hela ayan lyser i stället). Skäl: Mahads
  klagomål var pausen; ord-för-ord kräver filbyten per aya. Alternativ: se
  NEEDS-DECISION 1.
- Beslut: klipp vid pauser 300 ms (inte 380): längre gav fler kapningar mitt i
  ord hos Alafasy. Madd-svansar hanteras med ihopslagen omavkodning i stället.
- Beslut: madd döms bara för madd lazim, och bara under halva längden (ordtider
  för grova för 2 takter, mätt).
- Känd gräns (mätt): telefonbandsfiltret i stresstestet tar bort s-ljudet i
  بِسْمِ och ger ett fel ord; en webbläsarmikrofon har fullt band.
- Känd gräns: provat i Chrome på Mac med falsk mikrofon och dold panel; iPhone och
  Android är inte provade här.
- `next lint` saknar ESLint-konfiguration i repot (CI kör den inte); inte skapad.

## 2026-10-25 — Före bygget: läget, mätt

Utgångspunkt: `origin/main` @ `38d2b06` (PR #6). Den lokala utcheckningen i
`~/Projekt/Dugsi` låg tre PR:er efter och har en ocommittad ändring i
`package.json` (transformers.js som npm-beroende). Den är orörd; bygget sker i
worktree `~/Projekt/dugsi-tarteel` på grenen `feat/tarteel-lasning`.

Mätt, inte antaget:

| Vad | Resultat |
|---|---|
| Appens Quran-modell med grafikkort (`YunusZJ/...-ONNX`, fp16) | `decoder_model_merged_fp16.onnx` ger 404. Laddningen faller, märks som trasig i 7 dagar, appen använder allmän whisper-tiny |
| Samma modell utan grafikkort (q8) | Avkodaren är 315 MB |
| Allmän whisper-tiny på Alafasy, Al-Fatiha | "إياكنا أمولوائياكنا استعيين … الصراق المستطيع" |
| Allmän whisper-tiny på Husary, Al-Ikhlas | "قريهم أن الله أحد … كفوان أحد" |
| Tarteel whisper-tiny-ar-quran på Husary, Al-Ikhlas | ord för ord rätt |
| Samma på Alafasy med telefonfilter, brus och 12 % snabbare | ord för ord rätt (utom "إذ دنا" för "اهدنا") |
| Samma på hel sura som en bit (27 s) | tappade aya 2, "الرحمن" dubblerat. Korta bitar per paus tappar inget |
| Syntetiskt överhoppat ord (لله) | fångas, modellen hittar inte på ordet |
| Syntetiskt fel ord, upprepad aya | fångas respektive syns tydligt |
| Fart i webbläsaren, 6 s aya | grafikkort + WASM-avkodare 0,7 s, bara WASM 1,6 s |
| Ordtider från modellen mot Quran.com, 1:1 | inom ett par hundradelar |
| Shejk, aya-byte i Chrome på dator | 0 ms (förladdning fungerar här) |
| Shejk, surabyte Al Zain (helsura) | 335 ms tystnad och snurra i stället för spelknapp, på fast nät |
| Kod: förladdning på iPhone | `preload="auto"` ignoreras av iOS, nästa aya laddas först vid bytet |
| Kod: spelknappen | byts mot snurra vid `waiting` = "startknappen försvinner" |
| Kod: sparande | `logSession` anropas bara med `userId`, utloggade sparar inga fel |
| Kod: live-spåraren | ser bara 6 ord framåt och kliver ett ord per två missar, och tappar ord när webbläsarens taltjänst startar om vid en paus |
| Ordindelning Quran.com mot vår text | 28 av 6 229 ayat avviker (Alafasy) |
| mp3quran aya-tider | 115 inspelningar av hela suror med tider per aya, dokumenterat, CORS öppet |

## 2026-10-25 — Tre kritikrundor innan bygget

Plan 1 var: Quran-modellen i en worker, ljudet klipps vid pauser, en ny följare,
dom direkt efter sista pausen, shejken från en fil per sura, aya-meny och
markering, sparande för alla med typade fel.

### Runda 1 — sanning (kan Dugsi döma fel?)

1. Preliminära avkodningar av ett öppet segment klipper mitt i ett ord (uppmätt:
   "الدار" för ett halvt "الدين"). → De flyttar bara markören framåt, sista ordet
   kastas, de dömer aldrig.
2. Modellen kan tappa en hel aya inne i en lång bit (uppmätt). → Segment högst
   15 s (12 s kapade Al-Fatihas sista aya mitt i madden). En lucka på 4 ord eller mer inne i ett segment blir `unclear`. En hel
   aya blir "överhoppad" bara när ingen oförklarad röst finns mellan segmenten.
3. Upprepning (uppmätt) får inte räknas som tillagda ord. → Bästa försöket per
   ord gäller, rättelsen sparas som "rättat".
4. Basmala och isti'adha före suran kan få följaren att hoppa till 27:30. →
   Inledningen känns igen och konsumeras.
5. (Ändrat 2026-10-26, se nedan: vokaler döms nu.) Modellen skriver harakat men de jämförs inte. → Dugsi dömer ord, inte vokaltecken,
   och säger det.
6. Allmän whisper-tiny som reserv dömer fel. → Bort. Utan Quran-modell används
   webbläsarens taltjänst med samma konfidensgrind som förut, och det står vilken.
7. Modellen ligger i någon annans HF-repo. → Fast revision, Apache-2.0 krediteras,
   försvinner den faller appen tillbaka till webbläsarens taltjänst.
8. mp3quran-tiderna har en "aya 0" (inledning) och kan vara trasiga. → Tolkas och
   kontrolleras (ökande, rätt antal; loopens slut kläms till filens längd),
   annars spelas suran aya för aya. (Rättat efter granskning: först fanns ingen
   reserv.)
9. Att matcha shejk på namn kan ge fel röst. → Varje shejk kopplas till ett
   bestämt läsnings-id, bara Hafs.

### Runda 2 — robusthet (telefon, nät, minne, två körningar)

1. Silero VAD laddar en egen ONNX-runtime bredvid transformers.js. → Silero bort,
   segmentern ger tvekan och auto-stopp.
2. iOS dödade fliken vid avkodning av hela inspelningen. → Ingen avkodning av
   hela inspelningen längre, högst 12 s åt gången, kraschskyddet behålls.
3. Långsam enhet hinner inte med. → Avkodningstiden mäts; hinner den inte slås
   preliminära avkodningar av och resten avkodas efter stopp med förlopp.
4. Worker med CDN-import under `/Dugsi` på GitHub Pages. → Sökväg via
   `NEXT_PUBLIC_BASE_PATH`.
5. Låst skärm: rAF stannar, så upprepning av ett intervall skulle löpa förbi. →
   `timeupdate` (ca 4 gånger i sekunden) som reserv. Ingen extra timer.
6. Byte av sura på iPhone: samma ljudelement återanvänds (upplåst vid första
   trycket), nästa fil laddas 25 s före slut.
7. Spara sura för offline måste fungera i helsuraläget. → Samma cache, tiderna
   cachas också.
8. Start två gånger, stopp mitt i laddning, byte av sura mitt i. → Motorn har
   explicita tillstånd och avbryter gammalt arbete med token.

### Runda 3 — omfattning och vad Mahad kommer att säga

1. Allt på en gång blir halvbyggt. → Skivor S1–S7 i Mahads ordning, varje skiva
   körd och testad före nästa.
2. "Den hänger inte med." → Missas en aya hoppar markören dit du är inom en sekund
   efter nästa paus, och den missade ayan blir grå med "lyssna/recitera igen",
   inte röd.
3. "Startknappen försvinner." → Knappen finns alltid, laddning visas bredvid.
4. "Pausen mellan ayat." → Helsura-läget har inga filbyten inne i en sura. Det mäts
   i webbläsaren, och det sägs rakt ut att iPhone-beteendet bara kan bekräftas på en
   iPhone.
5. Ord-för-ord under lyssning försvinner för fyra shejker om helsura blir förval.
   → Ord-för-ord behålls för dem i aya-för-aya-läget; för de andra lyser hela ayan.
   Quran.com-alternativet ligger som beslut ovan.
6. Ingenting som fungerar idag får gå sönder: dölj ord och titta, tajweed,
   bokmärken, djuplänkar, inspelningar, "Correct"-klipp, madd-tid, statistik, mål,
   synk, offline, låsskärm, Al Zain, bönetider.
7. Hela skärmen-principen: mushaf-sidan är papper (undantaget), resten är redan
   fullbredd på telefon. Ingen omdesign i detta bygge.
8. "Klart" sägs inte före Naadirs CLEAN.

Plan 3 = ARCHITECTURE.md och GOALS.md.
