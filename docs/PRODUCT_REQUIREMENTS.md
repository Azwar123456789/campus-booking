# Campus Booking – produktkrav, gap-analyse og prioritering

**Status:** 2026-12-07. Ejer: Azwar Zarar (Campus Køreskole ApS). Dette dokument er den samlede produktvision for
den kommercielle løsning efter eksamen. Eksamenskatalogets formelle krav (REQUIREMENTS.md, DB1–DB26) har forrang,
hvis de kræver en anden prioritering. P2 dokumenteres, men implementeres ikke nu.

Verificeret eksamensversion før produktfasen: Git-tag `exam-verified-2026-12-07` (commit f7f7cbe, 29/29
produktionstjek). Ikke at forveksle med det endelige synopsis-tag `synopsis-2026-12-10`.

## 1. Vision

Campus Booking er et specialudviklet booking-, undervisnings- og administrationssystem til Campus Køreskole, som efter
eksamen skal kunne bruges kommercielt. Eksisterende kodebase, arkitektur, databasefundament og infrastruktur genbruges.

**Adgang fra hjemmesiden.** Eleven kommer ind via "Book køretid" under en kørelærers profil på campuskoreskole.dk
(kørelæreren er så valgt efter login) eller via "Elevlogin" i menuen. Portalen ligger på booking.campuskoreskole.dk,
API'et på api.booking.campuskoreskole.dk. Separat elev- og medarbejderlogin. Moderne, professionelt, responsivt design
i Campus Køreskoles identitet. WordPress-siden ændres ikke uden ejerens godkendelse.

**Elevportal (på sigt, web og Expo-app):** login med e-mail eller mobilnummer · hele forløbet fra start til slut ·
kommende og gennemførte lektioner · manglende aktiviteter · booke kørsel hos ønsket kørelærer · vælge manuel/automatgear ·
se ledige tider · booke teorihold · afbestille · ekstra kørelektioner på 45/90 min efter lovpakken · kørelærerens
kommentarer og smileys · faglig udvikling · betalingshistorik og restbeløb · ventelister · teori- og køreprøver med
resultater · dokumentstatus · skifte kørelærer uden at miste historik · Google/Apple Kalender · notifikationer ·
AI-feedback · PDF-eksport af forløb og modulplan.

**Kørelærerportal:** egen kalender · ledige dage og tider · gentagende arbejdstider · ferie, fridage, pauser · gear ·
booke registreret elev direkte (eleven får besked og kan afbestille efter reglerne) · flytte og aflyse · fremmøde,
gennemført undervisning, udeblivelse · underskrive undervisningsregistreringer · godkende moduler · fremmøde for flere
elever ved teori · relevante elevers forløb · evaluering efter hver kørelektion · kommentarer · mødested · notifikationer.

**Evaluering med smileys.** Fem områder: betjening af bilen; orientering i trafikken; placering og manøvrering;
hastighed og afstand; selvstændighed og trafiksikkerhed. Fem smileys: 😟 kræver meget øvelse · 🙁 kræver yderligere
øvelse · 😐 under udvikling · 🙂 godt · 😃 meget selvstændig. Plus kommentar. Eleven ser hver evaluering og sin udvikling.
Områderne skal kunne administreres uden kodeændringer, og historiske evalueringer skal bevare deres betydning.

**Administratorportal:** elever, kørelærere, roller og rettigheder · alle kalendere · teorihold med kapacitet ·
lovpakker, normalpakker, lynkursus · priser og ekstra lektioner · undervisningsplaner · booking- og afbestillingsregler ·
biler og geartyper · betalinger · prøver og dokumentstatus · vurderingsområder · ventelister og notifikationer ·
audit logs · rapporter · AI til/fra. Dashboard med elever, bookinger, aflysninger, gennemførte forløb, belægning og
økonomi. En administrator skal kunne være kørelærer med samme konto.

**Digital modulplan:** se afsnit 2. Booking, fremmøde, gennemførelse, faglig godkendelse og underskrift håndteres
separat. Smileys erstatter ikke obligatoriske godkendelser. En godkendelsesknap kaldes ikke en juridisk gyldig digital
underskrift, før løsningen er verificeret mod myndighedernes krav. Lektionsantal og forløb hardcodes ikke.

**Bookingregler.** Systemet forhindrer dobbeltbooking af kørelærere, elever og biler; booking uden for kørelærerens
tilgængelighed; over kapacitet; med forkert gear/biltype; i strid med obligatoriske krav; race conditions. Konfigurerbart
på sigt: maks. aktive bookinger, afbestillingsfrist, gebyrer, bookinghorisont, varighed, priser, pauser, valg af
kørelærer, ekstra undervisning. Eksisterende regler er foreløbige standardværdier. Constraints, transaktioner og
dataintegritet bevares.

**Fremtidige integrationer:** elevoprettelse via WordPress/Fluent Forms (sikker webhook, validering, idempotency) ·
e-mail, SMS, push · ventelister uden dobbeltreservation · betalingsoversigt med historiske priser · senere MobilePay og
kort · dokument- og prøveoversigt · ICS-kalender · dansk og engelsk · AI-feedback på kørelærerens faktiske vurderinger ·
PDF-eksport. Ingen betalte tjenester uden ejerens godkendelse. AI forbliver slået fra i produktion, indtil den er godkendt.

**Teknisk ramme.** NestJS, Next.js, Expo, PostgreSQL 18 (primær datakilde), TypeORM-migrations, JWT og roller, Docker
Compose, Caddy/HTTPS, GitHub Actions, GHCR, Hetzner. MongoDB, Neo4j og migratoren bevares til eksamen. Nye
databaseændringer er begrundede, versionsstyrede og testede. Syntetiske demodata bevares; rigtige elever blandes aldrig
med demodata.

## 2. Den officielle modulplan (research 2026-12-07)

- Bekendtgørelse nr. 1150 af 26. september 2025: køreuddannelsen tilrettelægges som et modulopbygget forløb; Færdselsstyrelsen
  fastsætter indholdet i undervisningsplaner. Gælder fra 1. juli 2026.
- Fra 1. juli 2026 skal alle kørelærere dokumentere med Færdselsstyrelsens officielle modulplaner (kategori B: version
  1.1, april 2026). Den gamle lektionsplan er erstattet.
- Overgang: elever startet før 1. juli 2026 kan skifte frem til 31. december 2026; derefter overføres de efter
  styrelsens retningslinjer (fx til modul 5 ved ikke-bestået teoriprøve). Teoriprøven bygger på de nye regler fra 1. januar 2027.
- Køreskoler **må integrere modulplanen i egne it-systemer, så længe den kan fremvises med styrelsens layout og logo**.
  Styrelsen kræver ikke et bestemt system. Digital underskrift i PDF-versionen kræver en ny, arkiveret version pr. underskrift.
- Styrelsen arbejder selv på digitale løsninger (MinKøreprøve, digital ansøgning 1. januar 2027; digital modulplan er
  nævnt som kommende). **Før P2-arbejdet på modulplanen skal det afklares, om styrelsens egen løsning gør en integration
  nødvendig i stedet for en egen implementering.**

Konsekvens for designet: modulplan = versioneret undervisningsplan (moduler → emner → krav), elevens forløb peger på én
planversion, og hver registrering (fremmøde, gennemført, godkendt, underskrevet) er sin egen række med hvem og hvornår.
Intet heraf er implementeret; en P1-demo skal tydeligt mærkes "demonstration – ikke verificeret mod Færdselsstyrelsens krav".

## 3. Gap-analyse (P0)

| P0-krav | Før denne fase | Nu (branch `feat/p0-portal`) |
|---|---|---|
| Elev- og medarbejderlogin | Ét login i API'et, ingen web-UI | `/` elevlogin, `/personale` medarbejderlogin; API afviser forkert portal med samme 401 som forkert password |
| Simpelt elevdashboard | Mangler (web var en tom Next.js-skabelon) | `/elev`: forløb, kommende lektioner, booking, teorihold, udvikling |
| Booking og afbestilling af kørsel | API komplet (låse, regler, 3 databaser) | UI på API'et; fejlkoder vises som dansk tekst |
| Kørelærerens kalender og ledige tider | API: opret lektion, liste pr. kørelærer | `/korelaerer`: kalender, opret ledig tid (45/90 min, gear, mødested), aflys |
| Manuel/automatgear | Mangler | Tid tilbyder manual/automatic/both (`lessons.transmission` + CHECK); elevens valg på bookingen; filter i liste; valg i UI. Lektionens gear også i MongoDB/Neo4j og migratoren |
| Elevens progression | API + view `student_progress` | Vist som fremskridtsbjælker |
| Simpel administratorportal | Mangler | `/admin`: nøgletal, alle kalendere, teorihold med kapacitet, elever, vurderingsområder |
| Smileyvurderinger | Kun fritekstnote | `evaluation_areas`, `lesson_evaluations`, `lesson_evaluation_scores`; kørelæreren evaluerer efter registreret gennemførelse; eleven ser en udviklingstabel |
| "Book køretid"-link med valgt kørelærer | Mangler | `users.booking_slug`; `?korelaerer=<slug>` huskes gennem login |

**Bevidst ikke i P0:** login med mobilnummer, gentagende arbejdstider/ferie (kørelæreren opretter tider enkeltvis),
kørelærer booker elev direkte, biler som selvstændig ressource (gear ligger på lektionen), admin som kørelærer,
httpOnly-cookie i stedet for sessionStorage.

## 4. Plan

**P0 (inden eksamen):** som tabellen ovenfor. Implementeret; mangler kørsel af verify/CI og DNS for booking-domænet.

**P1 (hvis tid og eksamenskrav tillader):** foreløbig digital modulplan (mærket demonstration) · lovpakker · teorihold
med fremmøde for flere elever (API'ets completion kan allerede registrere udeblivelser pr. elev) · e-mailnotifikationer
(kræver valg af afsender, se afsnit 6) · registrering af gennemført undervisning pr. modul · visuel AI-feedback på
smileydata (lokalt med Ollama; slået fra i produktion).

**P2 (efter eksamen):** juridisk verificeret digital underskrift · SMS og push · automatisk elevoprettelse via
WordPress · betalingsoversigt og -integration · ventelister · ICS-kalender · dokumenter og prøver · PDF · flere sprog ·
fuld mobilapp · udvidet administration, audit log og statistik · alt øvrigt i afsnit 1.

## 5. Konsekvenser for databaserne og testene

- **PostgreSQL:** én migration (`TransmissionAndEvaluations1796700000000`), kun nye kolonner og tabeller. Eksisterende
  kørelektioner får `manual`. Nye constraints: gear kun på kørelektioner, slug-format og -unikhed, score 1–5, FK'er med
  RESTRICT, og en trigger, der forhindrer omdøbning af et vurderingsområde (historikken bevarer sin betydning).
  App-login skriver evalueringer med upsert, så det stadig ikke har DELETE-ret.
- **MongoDB og Neo4j:** `transmission` er ført igennem extract → transform → load og lektionsvisningerne, så de tre
  databaser stadig giver identiske svar. Evalueringer migreres ikke: de er en Postgres-funktion, og NoSQL-delen er en
  sammenligning af bookingkernen (ADR-032).
- **Tests:** fixtures, der indsætter kørelektioner direkte, angiver nu gear (krævet af den nye CHECK); TRUNCATE-lister
  omfatter de nye tabeller. Ingen assertion er fjernet eller svækket. Ny `test/evaluations.e2e-spec.ts` (14 tests).
- **Seed:** samme brugere, lektioner og bookinger som før (slugs og gear bruger ingen tilfældighed; evalueringer har deres
  egen PRNG). Ca. 980 evalueringer og 4.900 smileys. `evaluation_areas` har 5 rækker: det er referencedata, ikke en entitet
  med forretningsdata, så 100-rækkers-kravet giver ikke mening for den tabel.

## 5b. Brugeroplevelse (P0-forbedring 2026-12-07)

- Fælles ramme for alle tre portaler: sidebar på desktop, menu på mobil, logo, farver og skrifttyper fra campuskoreskole.dk.
- Elev: Overblik (næste aftale, progression, genveje), Book kørsel (ugekalender med filter på kørelærer og gear), Mine
  tider (kommende med afbestilling, tidligere med kørelærerens noter), Teori, Min udvikling (smileys pr. køretime med
  køretime- og lektionsnummer samt alle kommentarer).
- Kørelærer: ugekalender i stil med Google Kalender. Ledig, booket (med elevens navn), gennemført (med fremmøde), aflyst og
  teori har hver sin farve; klik åbner tiden med deltagere, fremmøde, evaluering (kun kørsel) og aflysning.
- Admin: samme kalender med filter på kørelærer, teorihold, elevoversigt med søgning og sider, vurderingsområder.
- Bekræftelse før booking, afbestilling og aflysning. Vis/skjul adgangskode på begge logins.
- Progression tælles i lektioner à 45 minutter (ADR-036); en 90-minutters køretime er to lektioner.
- Næste fase: pagination af elever i API'et (i dag hentes ~150 rækker og sideinddeles i browseren), visning af
  kørelærerens egne pauser og blokeringer (kræver P1-funktionen), træk-og-slip i kalenderen.

## 6. Ejerens beslutninger (2026-12-07)

| Beslutning | Fase | Status |
|---|---|---|
| Portalen bruger Campus Køreskoles logo, farver og typografi fra campuskoreskole.dk | P0 | Implementeret: hjemmesidens logo, navy #0F2A52, gul #FFC533 (pilleknapper), Space Grotesk og Inter |
| DNS for booking.campuskoreskole.dk (A + AAAA) | P0 | Oprettet og verificeret af ejeren |
| E-mailafsender: info@campuskoreskole.dk | P1 | Noteret til e-mailnotifikationer |
| Afbestillingsfrist 24 timer som standard, konfigurerbar på sigt | P0 / P2 | Er standard i dag (`BOOKING_CANCELLATION_HOURS`); admin-UI i P2 |
| Almindelig praktisk kørsel bookes i 90 minutter | P0 | Standard ved oprettelse af ledig tid (45 min kan stadig vælges til ekstra kørsel) |
| Elever booker selv kun tider med start fra 08.00 til og med 17.00 | P0 | Håndhæves i API'et (Postgres, MongoDB og Neo4j, samme funktion) og i portalen |
| Kørelæreren bestemmer selv, hvilke dage og tider der åbnes | P0 | Som i dag: kørelæreren opretter ledige tider |
| Kørelæreren kan booke elever manuelt uden for disse tider og vælge andre starttider | P1 | Ikke implementeret; reglen ovenfor gælder kun elevens egen booking, så det kan tilføjes uden at ændre den |
| Pauser og blokerede tider | P1 | Ikke implementeret; databasen forhindrer allerede overlap med kørelærerens øvrige lektioner |
| Samme kørelærer kan tilbyde både manuel og automat; en ledig tid kan tilbyde manuel, automat eller begge | P0 | `lessons.transmission` = manual, automatic eller both |
| Booking i den ene geartype blokerer samme tid for den anden | P0 | En køretid har kapacitet 1, så bookingen optager tiden; eleven skal vælge gear på en "begge"-tid (`bookings.transmission`) |
| Administrator administrerer kørelærernes geartyper og bookinglinks | P1 | Data findes (`users.booking_slug`, gear pr. tid); admin-skærm mangler |
| Ekstra kørsel på 45 eller 90 min efter gennemført lovpakke | P2 | Kræver lovpakker (P1) |
| Maks. aktive bookinger: 3 som foreløbig standard | P0 | Uændret (`BOOKING_MAX_ACTIVE_DRIVING=3`) |

Begrænsning: MongoDB- og Neo4j-endpoints viser "both" og anvender tidsvinduet, men gemmer ikke elevens gearvalg på
bookingen. Gearvalget er en produktfunktion i Postgres; NoSQL-delen er en sammenligning af bookingkernen (ADR-032).

Kilder: [Bekendtgørelse nr. 1150/2025](https://www.retsinformation.dk/eli/lta/2025/1150/pdf) ·
[Modulplan kategori B, version 1.1](https://cdn.fstyr.dk/faerdselsstyrelsen/Media/639141849506212908/fs-a5-modulplan-kategori-b-version-11-april-2026-digital.pdf) ·
[Retningslinjer for overførsel](https://cdn.fstyr.dk/faerdselsstyrelsen/Media/639174646219882898/retningslinjer-for-overfoersel-til-den-moderniserede-koereuddannelse.pdf) ·
[Sådan udfylder du modulplanen digitalt](https://cdn.fstyr.dk/faerdselsstyrelsen/Media/639141909356902564/guide_saadan-udfylder-du-modulplanen-digitalt.pdf) ·
[Færdselsstyrelsens webinar, 21. august 2026](https://cdn.fstyr.dk/faerdselsstyrelsen/Media/639233369148186019/branchen-praesentation-til-webinar-21-august-2026.pdf)
