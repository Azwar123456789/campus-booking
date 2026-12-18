# 01 – Krav: SRS, MoSCoW, user stories og sporbarhed

> **Retrospektiv dokumentation, skrevet 17.12.2026.** SRS'en, user stories og acceptkriterierne er udledt af det færdige
> system: koden, testene, `docs/PLAN.md`, `docs/PRODUCT_REQUIREMENTS.md` og ejerens beslutninger. De fandtes ikke i denne
> form under udviklingen. Kun MoSCoW-prioriteringen (afsnit 2) blev skrevet før implementeringen (25.11.2026).

## 1. Software requirements specification (kort)

**Formål.** Campus Booking er et booking- og undervisningssystem for Campus Køreskole ApS i Køge. Elever booker køretimer
og teorihold og følger deres fremskridt; kørelærere styrer tider, fremmøde og evalueringer; administrationen har overblik.

**Brugere og roller.**

| Rolle | Klienter | Antal i demoen |
| --- | --- | --- |
| Elev (`student`) | Mobilapp (Expo) og webportal | 150 syntetiske |
| Kørelærer (`instructor`) | Webportal og mobilapp (medarbejderlogin) | 12 |
| Administrator (`admin`) | Webportal | 2 |

**Afgrænsning.** Kun syntetiske data. Ikke med: betaling, køreprøvebooking, App Store-udgivelse, oprettelse af brugere i
UI'et (brugere kommer fra seed), WebSocket-liveopdatering, e-mail og push.

### Funktionelle krav

| ID | Krav | Rolle |
| --- | --- | --- |
| FR-01 | Login med e-mail og password; separat elev- og medarbejderlogin; JWT i 60 min | Alle |
| FR-02 | Se ledige køretider og teorihold, filtreret på kørelærer og gear | Elev |
| FR-03 | Booke en ledig tid efter reglerne: ingen dobbeltbooking, ingen overlap, højst 3 kommende køretimer, start 08–17 | Elev |
| FR-04 | Afbestille gratis indtil 24 timer før | Elev |
| FR-05 | Se egne bookinger samlet (kommende, tidligere, afbestilte; kørsel og teori) | Elev |
| FR-06 | Se eget fremskridt mod målet i 45-minutters lektioner og egne evalueringer | Elev |
| FR-07 | Oprette ledige tider (45/90 min, gear, mødested); databasen afviser overlap for kørelæreren | Kørelærer |
| FR-08 | Booke en ny eller eksisterende ledig tid direkte til en elev | Kørelærer |
| FR-09 | Redigere og aflyse egne tider | Kørelærer |
| FR-10 | Registrere fremmøde/udeblivelse og skrive noter | Kørelærer |
| FR-11 | Evaluere en gennemført køretime med en smiley (1–5) pr. område og en kommentar | Kørelærer |
| FR-12 | Finde elever (navn, e-mail, telefon) og se elevprofil | Kørelærer, admin |
| FR-13 | Se overblik, alle kalendere, vurderingsområder og AI-opsummering af en elevs forløb | Admin |

### Ikke-funktionelle krav

| ID | Krav | Hvordan det opfyldes |
| --- | --- | --- |
| NFR-01 | Ingen dobbeltbooking, heller ikke ved samtidige klik | Transaktion med rækkelås (elev → lektion), partial unique index, EXCLUDE-constraint (ADR-007, ADR-016) |
| NFR-02 | Rollebaseret adgang håndhæves i API'et | Globale guards, `@Roles()`, ejerskabstjek i services (ADR-027) |
| NFR-03 | Persondata og passwords beskyttes | bcrypt cost 12, ingen hash i svar, HTTPS, least-privilege databaselogins (ADR-017, ADR-028) |
| NFR-04 | Lister er altid begrænsede | Pagination med `limit` ≤ 100 og `hasMore` |
| NFR-05 | Svartider under 1 ms i databasen for de vigtigste forespørgsler | Indexes målt med `EXPLAIN ANALYZE` (`PERFORMANCE.md`) |
| NFR-06 | Kan udrulles og rulles tilbage uden datatab | Images med tags, backup før migration, navngivne volumes (ADR-024) |
| NFR-07 | Bruges på telefon og computer | Expo-app (iOS via Expo Go og web-build), responsiv Next.js-portal |
| NFR-08 | Dansk brugerflade, tider i Europe/Copenhagen | `@campus-booking/shared` (datoformat, fejltekster) |

## 2. MoSCoW (skrevet 25.11.2026 i `docs/PLAN.md`) og udfald

Prioriteringen er gengivet uændret fra `PLAN.md`; kolonnen "Udfald" er tilføjet 17.12 ud fra koden.

| Prioritet | Krav fra planen | Udfald 17.12 |
| --- | --- | --- |
| Must | Login for alle tre roller; RBAC i API'et | Implementeret |
| Must | Admin: opret/rediger elever og kørelærere | **Ikke implementeret**: brugere kommer fra seed; admin kan se og søge |
| Must | Instructor/admin: opret lektioner (køretime eller teorihold) | Implementeret |
| Must | Elev (mobil): se ledige tider, booke, aflyse | Implementeret (mobil og web) |
| Must | Bookingregler i backend | Implementeret og testet |
| Must | Instructor: markér gennemført | Implementeret |
| Must | Elev: dashboard med næste aktivitet og fremskridt | Implementeret |
| Must | Web: liste- og ugevisning | Implementeret |
| Must | Swagger, seed, tests af bookinglogik | Seed og tests implementeret; **Swagger ikke implementeret** (endpoints er dokumenteret i README) |
| Must | Docker Compose, Hetzner, HTTPS, CI/CD, README | Implementeret |
| Should | WebSocket-liveopdatering | Ikke implementeret (fravalgt, `REQUIREMENTS.md`) |
| Should | Admin-dashboard med nøgletal | Implementeret (`/admin`) |
| Should | Natlig `pg_dump` + gendannelsestest | Implementeret i produktionen (cron 8.12) |
| Should | Rollback via image-tag | Implementeret og brugt (demo V6 → V5 → V7, 16.12) |
| Could | Drag-and-drop-kalender, push, e-mail, teoriemne-checkliste | Ikke implementeret |
| Won't | Betaling, køreprøve, App Store, integration med hjemmesiden | Ikke implementeret (som planlagt) |

Undervejs kom nye krav til, besluttet af ejeren 7.12 (gear, 90-minutters køretider, bookingtid 08–17, smileyevalueringer;
`PRODUCT_REQUIREMENTS.md`, afsnit 6) og 16.12 (kørelærerens værktøjer og mobilfaner; ADR-039).

## 3. User stories med acceptkriterier

Format: *Som <rolle> vil jeg <handling>, så <værdi>.* Acceptkriterier som Givet/Når/Så. Testnavne er de faktiske navne
i `apps/api/test/*.e2e-spec.ts` (e2e mod rigtig PostgreSQL) eller `packages/shared/src/shared.test.ts` (unit).

**US-01 (Must) Login.** Som bruger vil jeg logge ind, så jeg kun ser det, min rolle må.
1. Givet korrekte oplysninger, når jeg logger ind, så får jeg et token og min bruger uden password-hash. *(auth: "returns a token and the user without the password hash")*
2. Givet intet eller et manipuleret token, når jeg kalder API'et, så svarer det 401. *(auth: "requires a token (401)", "rejects a tampered token (401)")*
3. Givet en elevkonto, når jeg bruger medarbejderlogin, så afvises jeg uden at rollen afsløres. *(evaluations: "separates the student and the staff login without revealing the role")*

**US-02 (Must) Ledige tider.** Som elev vil jeg se ledige tider med filtre, så jeg kan finde en, der passer.
1. Givet fulde og aflyste tider, når jeg henter listen, så ser jeg kun bookbare. *(lessons: "shows students only bookable lessons and filters full ones")*
2. Givet mange tider, når jeg henter listen, så får jeg højst 100 og ved, om der er flere. *(lessons: "paginates and says whether there is a next page", "never returns unlimited data (limit max 100)")*
3. Givet et gearfilter, når jeg filtrerer, så ser jeg kun passende tider. *(evaluations: "filters lessons by gear type")*

**US-03 (Must) Booke køretid.** Som elev vil jeg booke en ledig køretid, så jeg kan planlægge mit forløb.
1. Givet en ledig tid, når jeg booker, så er den min. *(bookings: "books a free lesson")*
2. Givet to elever, der booker samme tid samtidig, så får kun én den. *(bookings: "lets only one of two students get the same driving lesson")*
3. Givet en overlappende booking, når jeg booker, så afvises det. *(bookings: "rejects a lesson that overlaps another booking of the same student")*
4. Givet tre kommende køretimer, når jeg booker en fjerde, så afvises det. *(bookings: "limits the number of upcoming driving lessons (ADR-018)")*
5. Givet et dobbeltklik, så oprettes kun én booking. *(bookings: "stops a double click from creating two bookings")*
6. Givet en starttid før 08 eller efter 17, så afvises min booking. *(evaluations: "lets students book only from 08:00 to 17:00 Danish time"; shared: "accepts 08:00 and 17:00 and refuses 07:30 and 17:30")*

**US-04 (Must) Teorihold.** Som elev vil jeg tilmelde mig et teorihold, så jeg kan følge teorien.
1. Givet et hold med 3 pladser og 8 samtidige tilmeldinger, så får præcis 3 plads. *(bookings: "never overbooks: 8 students race for a theory class with 3 seats")*
2. Givet et fuldt hold, så afvises tilmeldingen. *(bookings: "rejects a lesson that is full")*

**US-05 (Must) Afbestille.** Som elev vil jeg afbestille, så tiden bliver fri.
1. Givet mere end 24 timer til start, når jeg afbestiller, så lykkes det, og jeg kan booke igen. *(bookings: "cancels in time, and the student can book again afterwards")*
2. Givet under 24 timer, så afvises afbestillingen. *(bookings: "rejects a cancellation less than 24 hours before the lesson"; shared: "refuses cancelling less than 24 hours before")*

**US-06 (Must) Mine bookinger.** Som elev vil jeg se alle mine bookinger samlet, så jeg ikke skal lede.
1. Givet kommende og tidligere bookinger, så vises den næste først og den seneste tidligere først. *(shared: "puts the next appointment first and the most recent earlier one first")*
2. Givet et filter, så vises kun kørsel eller teori. *(shared: "filters on driving or theory")*
3. Selve visningen i app og portal har ingen automatisk test.

**US-07 (Must) Fremskridt.** Som elev vil jeg se mit fremskridt, så jeg ved, hvor langt jeg er.
1. Givet en gennemført 90-minutters køretime, så tæller den som to lektioner. *(lessons: "counts driving progress in 45-minute lessons: a 90-minute booking is two (ADR-036)"; shared: "counts a 90-minute driving lesson as two 45-minute lessons")*
2. Givet flere lektioner end målet, så vises de ekstra særskilt. *(shared: "shows extra lessons beyond the goal separately")*

**US-08 (Must) Oprette tider.** Som kørelærer vil jeg oprette ledige tider, så elever kan booke dem.
1. Givet en ny tid, når jeg opretter den, så er den min og bookbar. *(lessons: "lets an instructor create their own lesson")*
2. Givet en tid, der overlapper en af mine, så afvises den med 409. *(lessons: "turns the EXCLUDE constraint into 409 INSTRUCTOR_OVERLAP"; database-constraints: "rejects two overlapping lessons for the same instructor")*
3. Givet en elev, så kan jeg ikke oprette tider. *(lessons: "forbids students (403)")*

**US-09 (Should, 16.12) Booke til en elev.** Som kørelærer vil jeg booke direkte til en elev, så jeg kan planlægge for eleven.
1. Givet en elev, når jeg opretter en tid med eleven, så oprettes tid og booking sammen. *(staff-tools: "creates the lesson and the booking together")*
2. Givet en eksisterende ledig tid, så kan jeg booke den til eleven. *(staff-tools: "books an own free slot for a student")*
3. Givet at eleven allerede har en tid på det tidspunkt, så oprettes intet. *(staff-tools: "creates nothing when the student already has a lesson then")*
4. Givet en anden kørelærers tid, så afvises det. *(staff-tools: "refuses another instructor’s lesson and a missing studentId")*

**US-10 (Should) Redigere og aflyse.** Som kørelærer vil jeg flytte eller aflyse en tid, så kalenderen passer.
1. Givet en ledig fremtidig tid, når jeg flytter den, så ændres tid og sted. *(staff-tools: "moves a free lesson and changes the place")*
2. Givet en booket tid, så kan den ikke flyttes. *(staff-tools: "refuses to change a booked lesson")*
3. Givet en aflysning, så aflyses bookingerne samtidig. *(lessons: "cancels a future lesson and its bookings together")*

**US-11 (Must) Fremmøde.** Som kørelærer vil jeg registrere en lektion som gennemført, så elevens fremskridt opdateres.
1. Givet en startet lektion, når jeg registrerer den, så opdateres lektion og bookinger i én transaktion. *(lessons: "completes the lesson and all bookings in one transaction")*
2. Givet en lektion, der ikke er startet, eller en anden kørelærers, så afvises det. *(lessons: "refuses lessons that have not started, and other instructors")*

**US-12 (Should) Evaluere.** Som kørelærer vil jeg give smileys og en kommentar, så eleven kan se sin udvikling.
1. Givet en gennemført køretime, så gemmes én smiley pr. område, og eleven ser den. *(evaluations: "stores one smiley per area, and the student sees it")*
2. Givet en anden elev, så ser hun intet. *(evaluations: "stays private: another student sees nothing")*
3. Givet et manglende område eller en score uden for 1–5, så afvises evalueringen. *(evaluations: "needs exactly one score from 1 to 5 for every active area")*

**US-13 (Should, 16.12) Finde elever.** Som kørelærer vil jeg søge elever og se deres profil, så jeg kan hjælpe dem.
1. Givet et navn, en e-mail eller et telefonnummer, så findes eleven. *(staff-tools: "finds students by name, e-mail and phone number")*
2. Givet en elev, der prøver, så afvises adgangen til andres data. *(staff-tools: "keeps student data from students and unknown ids")*

**US-14 (Should) Admin-overblik.** Som administrator vil jeg se nøgletal, så jeg kan følge driften.
1. Givet en admin, så vises overblikket; andre afvises. *(evaluations: "gives admins an overview and nobody else")*

**US-15 (Could) Vurderingsområder.** Som administrator vil jeg tilføje og deaktivere områder uden at ændre gamle evalueringer.
1. Givet et område, så kan det ikke omdøbes, uanset hvem der prøver. *(evaluations: "keep their wording: the database refuses a rename, whoever asks")*
2. Givet en kørelærer, så kan han ikke tilføje områder. *(evaluations: "can be added and deactivated by an admin, never by an instructor")*

**US-16 (Could) AI-opsummering.** Som administrator vil jeg få en kort opsummering af en elevs forløb.
1. Givet en elev med lektioner, så genereres, gemmes og vises en opsummering. *(ai: "generates, stores and lists a summary")*
2. Givet en elev, så kan hun kun læse sine egne. *(ai: "lets only instructors and admins generate, and students read only their own")*
3. Ingen persondata sendes til modellen. *(unit: "sends no personal data (data minimisation)")*

## 4. Sporbarhed

| Story | Krav | Eksamenskrav | Tests (fil: antal relevante tests) | Manuel test |
| --- | --- | --- | --- | --- |
| US-01 | FR-01, NFR-02, NFR-03 | F3 | auth: 5, evaluations: 1 | Login på desktop, iPhone Safari, Expo Go (16.12) |
| US-02 | FR-02, NFR-04 | F3 | lessons: 3, evaluations: 1 | iPhone (9.12) |
| US-03 | FR-03, NFR-01 | F3, P1 | bookings: 7, evaluations: 1, shared: 1 | iPhone (9.12) |
| US-04 | FR-03, NFR-01 | F3 | bookings: 2 | – |
| US-05 | FR-04 | F3 | bookings: 2, shared: 2 | iPhone (9.12) |
| US-06 | FR-05 | P9 | shared: 2 | – |
| US-07 | FR-06 | – | lessons: 1, shared: 2 | – |
| US-08 | FR-07 | F3 | lessons: 2, database-constraints: 3 | – |
| US-09 | FR-08 | P8 | staff-tools: 7 | – |
| US-10 | FR-09 | P8 | staff-tools: 4, lessons: 1 | – |
| US-11 | FR-10 | P8 | lessons: 3 | – |
| US-12 | FR-11 | P8 | evaluations: 6 | – |
| US-13 | FR-12 | P8 | staff-tools: 4 | – |
| US-14 | FR-13 | – | evaluations: 1 | – |
| US-15 | FR-13 | – | evaluations: 3 | – |
| US-16 | FR-13 | U6, DB18 | ai: 3, unit: 2 | Ikke kørt med en rigtig model |

"–" betyder, at der ikke er dokumenteret en manuel test. Antallet af tests er talt i testfilerne 17.12; e2e-tallet i alt var
103/103 grønne 16.12 (før gentagelsestestene blev fjernet).
