# EXAM_GUIDE – Databaser 2: forstå, forklare og demonstrere Campus Booking

> **Databaser 2 er afsluttet (12.12.2026, karakter 10).** Guiden bevares som historik. Til de aktuelle fag:
> [`EXAM_GUIDE_FULLSTACK.md`](EXAM_GUIDE_FULLSTACK.md) og [`EXAM_GUIDE_DEVENV.md`](EXAM_GUIDE_DEVENV.md).

Guiden er skrevet til mig selv som forberedelse til den mundtlige eksamen (12.12.2026: 10 min oplæg, 15 min
eksamination). Hvert emne har samme opbygning: **problem** i Campus Booking, **hvor** det er implementeret, **sådan
virker det**, **demo**, **hvorfor** og **afvejninger**, og **spørgsmål**, jeg kan forvente. Demoerne kører på lokale
demodata (`docs/sql/demo/00-README.md`); produktionen vises kun læsende.

Skelnen mellem pensum og projekt: alt under "Sådan virker det" er implementeret og testet. Teori, der kun bruges til
perspektivering, står samlet i afsnit 19 og må ikke præsenteres som noget, systemet gør.

---

## 0. Oplægget på 10 minutter (forslag)

1. **Kontekst (1 min):** køreskole i Køge; elever booker køretimer og teori, kørelærere styrer kalender og evaluerer.
   Kerneproblemet: to elever må aldrig få samme tid, og reglerne skal holde, også når to klik kommer samtidig.
2. **Datamodel (2 min):** ER-diagrammet (`docs/DATABASE.md`), 3NF, constraints som sidste forsvarslinje.
3. **Samtidighed (2 min):** bookingtransaktionen med fast låserækkefølge; demo 01 (to samtidige bookinger) i DataGrip.
4. **Performance (1,5 min):** `EXPLAIN ANALYZE` før og efter index; `hasMore` frem for `count(*)` (E6).
5. **Tre databaser (2 min):** samme booking i MongoDB (indlejrede dokumenter) og Neo4j (relationer); migratoren og dens
   validering; hvorfor PostgreSQL er den primære.
6. **Drift og sikkerhed (1,5 min):** fire logins efter least privilege, backup med gendannelsestest, Hetzner bag Caddy.

---

## 1. Hvorfor PostgreSQL er den primære database

**Problem:** et bookingsystem er transaktionelt (OLTP) med hårde regler: kapacitet, ingen overlap, frister.

**Begrundelse:** reglerne kan udtrykkes i databasen selv (FK, CHECK, partial UNIQUE, EXCLUDE med GiST), transaktioner er
ACID med rækkelåse og valgbare isolationsniveauer, og SQL er stærk til de rapporter, administrationen har brug for (joins,
aggregering, window functions, views). MongoDB og Neo4j er implementeret med samme funktionalitet for at kunne sammenligne
(`docs/ALTERNATIVES.md`, afsnit 4), men begge flytter regler fra databasen ud i koden.

| | PostgreSQL | MongoDB | Neo4j |
| --- | --- | --- | --- |
| Model | Tabeller i 3NF | Én lektion = ét dokument med bookinger indeni | Noder (User, Lesson) og relationer (TEACHES, BOOKED) |
| Integritet | FK, CHECK, UNIQUE, EXCLUDE, trigger | Ingen FK; regler i koden; unikt index på e-mail | Uniqueness constraints; resten i koden (Community) |
| Dobbeltbooking forhindres af | Rækkelåse + partial unique index | Transaktion med write conflict + betinget `updateOne` | Skrivelåse på noder i fast rækkefølge |
| Stærkest til | Regler, rapporter | Læsning af hele kalenderen uden joins | Spørgsmål om forbindelser over flere led |
| Svagest til | Mange-leds stier (mange joins) | Joins og regler på tværs af dokumenter | Aggregering over hele datasættet |

**Spørgsmål:** Hvorfor ikke MongoDB, når den skalerer horisontalt? (Datamængden er lille; reglerne er det svære, og de hører
hjemme i databasen.) Hvornår ville du vælge Neo4j? (Til analyse af relationer, fx hvem der har haft hvilke lærere, som
et lag ved siden af, polyglot persistence.)

---

## 2. Datamodel, ER-diagram og normalisering

**Problem:** brugere med forskellige roller, lektioner af to typer, bookinger med historik, evalueringer og AI-tekster.

**Hvor:** `apps/api/src/database/migrations/` (skemaet), `docs/DATABASE.md` (ER-diagram), entities i `apps/api/src/*/entities`.

**Sådan virker det:** 8 tabeller og ét view. `users` har én række pr. person med en rolle; elevdata ligger i
`student_profiles` (1:1), så kørelærere ikke har tomme kolonner. `lessons` dækker både køretimer og teori (`type`), og
`bookings` er mange-til-mange mellem elever og lektioner med egen status. Bookinger slettes aldrig, de får status
`cancelled` (historik). Evalueringer er normaliseret i tre tabeller: `evaluation_areas`, `lesson_evaluations` (én pr.
booking) og `lesson_evaluation_scores` (én pr. område, sammensat PK). Fremskridt gemmes ikke, det beregnes (afsnit 9).

**Demo:** DataGrip → højreklik på skemaet → *Diagrams → Show Diagram*; sammenlign med `docs/DATABASE.md`.

**Hvorfor og afvejninger:** 3NF giver ét sted pr. faktum og ingen opdateringsanomalier. Prisen er joins ved læsning, som
indexes gør billige (afsnit 6). Én tabel til to lektionstyper (ADR-006) giver én kalenderquery; prisen er kolonner, der kun
giver mening for den ene type, og det løses med CHECK (`capacity = 1` og gear kun for kørsel).

**Spørgsmål:** Hvilken normalform, og hvorfor ikke højere? Hvor har du bevidst denormaliseret? (Kun i MongoDB:
`bookedCount` og lærerens navn som snapshot.) Hvorfor UUID som PK? (Kan dannes uden databasen, afslører ikke antal.)

---

## 3. Constraints og trigger – databasen som sidste forsvarslinje

**Problem:** en fejl i koden, et script eller en DataGrip-session må ikke kunne skabe ugyldige data.

**Hvor:** migrations (`CHK_*`, `UQ_*`, `FK_*`, `EXCL_lessons_instructor_no_overlap`, `UQ_bookings_active_lesson_student`,
`TRG_evaluation_areas_fixed_wording`); oversigt i `docs/DATABASE.md`; fejlkoder oversat til HTTP i
`apps/api/src/common/postgres-errors.ts` og `bookings/booking-error.filter.ts`.

**Sådan virker det:**
- `EXCLUDE USING gist (instructor_id WITH =, tstzrange(starts_at, ends_at, '[)') WITH &&) WHERE status <> 'cancelled'`:
  en kørelærer kan ikke have to overlappende lektioner. `[)` gør 08:00–09:30 og 09:30–11:00 lovlige. Kræver `btree_gist`.
- Partial unique index `(lesson_id, student_id) WHERE status = 'booked'`: én aktiv booking pr. elev og lektion, men en
  elev kan booke igen efter en afbestilling.
- CHECK-regler, der kun ser én række: tider, kapacitet, gear kun på kørsel, note kun efter lektionen, score 1–5.
- FK med `ON DELETE RESTRICT`: man kan ikke slette en bruger med historik; brugere deaktiveres i stedet.
- Trigger `BEFORE UPDATE OF code, name ON evaluation_areas`: et vurderingsområde kan ikke omdøbes, fordi gamle smileys så
  ville skifte betydning. Et nyt område oprettes, og det gamle deaktiveres.

**Demo:** `docs/sql/demo/07-constraints.sql` i DataGrip: otte afviste sætninger med hver sin fejlkode, alt rullet tilbage.

**Hvorfor og afvejninger:** CHECK kan ikke se andre rækker. Regler som "eleven må ikke have to bookinger på samme tid"
eller "højst tre kommende køretimer" håndhæves derfor i transaktionen (afsnit 4). En trigger kunne gøre det, men skjuler
logik; jeg bruger kun én trigger, til en regel der skal gælde for alle logins.

**Spørgsmål:** Forskellen på UNIQUE og EXCLUDE? Hvorfor partial index? Hvorfor RESTRICT og ikke CASCADE? Hvornår ville du
bruge en trigger mere?

---

## 4. Transaktioner, låse og beskyttelse mod dobbeltbooking

**Problem:** to elever klikker på den sidste plads samtidig (lost update), eller én elev booker to tider, der overlapper.

**Hvor:** `apps/api/src/bookings/bookings.service.ts` → `book()` (linje ~44), `hasOverlappingBooking()`,
`countActiveDriving()`, `cancel()`; `apps/api/src/lessons/lessons.service.ts` → `complete()` og `cancel()`.

**Sådan virker det:** én transaktion pr. booking, der låser rækker med `SELECT … FOR UPDATE` i en fast rækkefølge:
først eleven, så lektionen. Mens begge låse holdes, kontrolleres: lektionen er planlagt og ikke startet, starttid
08:00–17:00 for elevens egen booking, gear, ikke allerede booket, ledig plads, intet overlap med elevens andre bookinger,
højst tre kommende køretimer. Derefter `INSERT`. En anden transaktion, der vil booke samme lektion eller som samme elev,
venter på låsen og ser derefter den nye booking (READ COMMITTED læser committede data pr. sætning). Partial unique index
er sikkerhedsnettet, hvis koden en dag tager fejl. `complete()` opdaterer lektionen og alle dens bookinger i én
transaktion: enten registreres hele fremmødet, eller intet.

**Demo:** `docs/sql/demo/01-overbooking.sql` i to DataGrip-konsoller: uden lås bliver begge bookinger gemt; med
`FOR UPDATE` venter session 2, og kapaciteten holder. Testen `apps/api/test/bookings.e2e-spec.ts` sender samtidige bookinger
og forventer præcis én succes.

**Hvorfor og afvejninger:** pessimistisk låsning, fordi konflikter er sandsynlige på populære tider, og fordi en
fejl er dyr. Fast låserækkefølge forhindrer deadlocks mellem bookinger (ADR-016). `lock_timeout = 3s` på app-loginet
sikrer, at en hængende transaktion ikke får API'et til at vente for evigt. Alternativet SERIALIZABLE (afsnit 5) kræver
retry-logik i koden; optimistisk låsning med versionsnummer giver flere fejl under belastning.

**Spørgsmål:** Hvad er en lost update? Hvorfor låser du eleven og ikke kun lektionen? (Overlap og maks. tre køretimer er
regler pr. elev.) Hvad sker der, hvis to transaktioner låser i modsat rækkefølge? Hvorfor er en booking én plads, og
hvordan blokerer en "begge gear"-tid den anden geartype? (Kapacitet 1: tiden er én bil.)

---

## 5. Isolationsniveauer og deadlocks

**Problem:** hvad en transaktion må se af andres ændringer, og hvad der sker, når to venter på hinanden.

**Hvor:** appen bruger Postgres' standard READ COMMITTED med eksplicitte låse; migratoren læser i
`REPEATABLE READ READ ONLY` (`apps/api/src/migrator/extract.ts`), så alle tabeller læses fra samme snapshot.

**Sådan virker det:** Postgres bruger MVCC: læsere blokerer ikke skrivere. READ COMMITTED giver et nyt snapshot pr.
sætning; REPEATABLE READ ét snapshot for hele transaktionen (i Postgres også uden phantom reads); SERIALIZABLE (SSI)
afbryder en transaktion med `40001`, hvis resultatet ikke svarer til en seriel kørsel. En deadlock opdages af Postgres, som
afbryder den ene transaktion med `40P01`.

**Demo:** `02-isolation-levels.sql` (non-repeatable read og phantom read), `03-serializable.sql` (write skew afvist med
`40001`), `04-deadlock.sql` (omvendt låserækkefølge giver `40P01`; fast rækkefølge undgår det).

**Afvejninger:** højere isolation giver færre anomalier, men flere afbrudte transaktioner og retries. Postgres har ikke
"dirty reads" i noget niveau (READ UNCOMMITTED opfører sig som READ COMMITTED), i modsætning til MySQL.

**Spørgsmål:** Hvilket niveau bruger appen, og hvorfor er det nok? Hvorfor bruger migratoren REPEATABLE READ? Hvad er write
skew? Hvordan opdager Postgres en deadlock?

---

## 6. Indexes, query optimization og EXPLAIN ANALYZE

**Problem:** kalenderen skal være hurtig, også med mange års lektioner.

**Hvor:** indexes i `InitialSchema` og `LessonNotesProgressAi`; analysen i `docs/PERFORMANCE.md`; scripts i `docs/sql/perf/`
og `scripts/perf-analysis.sh` (333.640 lektioner à 90 min, PostgreSQL 18.7, 5 varme kørsler).

**Sådan virker det:** `IDX_lessons_starts_at` dækker alle kalenderqueries (filter og sortering på tid). Det partial unique
index på bookinger er samtidig et covering index til at tælle optagne pladser (`Index Only Scan`). Målinger (median af 5): E1 uden index
`Parallel Seq Scan` 19,990 ms, med index 0,029 ms. Den største forbedring kom fra at omskrive queryen: `count(*) OVER ()` til
et total kostede 7,839 ms; `LIMIT + 1` og `hasMore` 0,444 ms (E6). Den første kørsel efter indlæsning er ikke en kold
måling: siderne ligger i bufferen, men visibility map mangler indtil `VACUUM` (heap fetches).

**Demo:** `bash scripts/perf-analysis.sh`, derefter `docs/sql/perf/02-explain.sql` og `03-experiments.sql` i DataGrip mod
`campus_booking_perf`. Læs planen nedefra: node-type, `rows` (estimat mod faktisk), `Buffers: shared hit/read`, tid.

**Hvorfor og afvejninger:** indexes er målt og begrundet; to forslag blev forkastet, fordi planneren ikke brugte dem
(composite `(instructor_id, starts_at)`, index på lav-kardinalitets `status`). Hvert index koster plads og skrivetid.

**Spørgsmål:** Hvad er forskellen på EXPLAIN og EXPLAIN ANALYZE? Hvornår ignorerer planneren et index? Hvorfor står
ligheds-kolonnen først i et composite index? Hvad er en index-only scan, og hvorfor kræver den VACUUM?

---

## 7. Pagination

**Problem:** ingen endpoint må returnere ubegrænsede data.

**Hvor:** `apps/api/src/common/pagination.ts` (`PageQuery`, `limit` ≤ 100), `LessonsService.list`,
`StaffService.students`; kalenderen er begrænset til 14 dage.

**Sådan virker det:** `LIMIT limit + 1 OFFSET (page - 1) * limit`; findes den ekstra række, er `hasMore = true`.
Ingen `count(*)`, så `LIMIT` kan stoppe scanningen tidligt.

**Afvejninger:** OFFSET bliver langsommere dybt i listen; keyset pagination (`WHERE starts_at > sidste`) er bedre ved store
mængder, men giver ikke sidetal. Uden total kan UI'et ikke vise "side 3 af 8".

**Spørgsmål:** Hvorfor ikke total? Hvad er keyset pagination?

---

## 8. Sikkerhed: hashing, SQL injection og least privilege

**Problem:** et kompromitteret API eller et lækket password må gøre mindst mulig skade.

**Hvor:** `apps/api/src/auth/auth.service.ts` (bcrypt cost 12, ens svar ved ukendt e-mail og forkert password),
`apps/api/src/database/role-statements.ts` (logins og rettigheder), DTO'er med class-validator, `docs/SECURITY.md`.

**Sådan virker det:**
- Passwords gemmes som bcrypt-hash med salt; et forkert login tager lige lang tid, uanset om e-mailen findes.
- Alle queries er parameteriserede (`$1`, `$2`); søgning escaper `%` og `_` i ILIKE. Input valideres før det når en query.
- Fire logins: `campus` (admin, kun til rolleopsætning), `campus_migrator` (ejer skemaet, kører migrationer),
  `campus_app` (API'et: kun `SELECT`, `INSERT`, `UPDATE`; intet `DELETE`, ingen DDL; `lock_timeout` 3 s,
  `statement_timeout` 5 s, højst 30 forbindelser), `campus_readonly` (DataGrip, rapporter, migratorens udtræk;
  `default_transaction_read_only`). MongoDB har en custom rolle med kun find/insert/update.
- Databaserne har ingen porte ud af serveren; kun Caddy svarer på 80/443.

**Demo:** `docs/sql/demo/06-privileges.sql` som `campus_app`: `DELETE` og `DROP TABLE` afvises med `42501`.

**Afvejninger:** uden DELETE-ret må evalueringer gemmes med upsert i stedet for slet-og-indsæt. Row level security er ikke
brugt; ejerskab (en elev ser kun egne data) tjekkes i services.

**Spørgsmål:** Hvorfor bcrypt og ikke SHA-256? Hvad gør et parameteriseret query sikkert? Hvad kan en angriber, der
overtager API'et, gøre i databasen? Hvorfor er migrator og app forskellige logins?

---

## 9. Views og afledte data: progression

**Problem:** eleven skal se sin progression, men et gemt tal kan blive forkert.

**Hvor:** viewet `student_progress` (migrations `LessonNotesProgressAi` og `ProgressCountsLessons`),
`apps/api/src/students/progress.service.ts`.

**Sådan virker det:** viewet tæller gennemførte køretimer i lektioner à 45 min (`floor(varighed / 45 min)`; en
90-minutters køretime er to), teorihold, udeblivelser og kommende bookinger med `count(*) FILTER (WHERE …)`. MongoDB
(`$floor` i en aggregation pipeline) og Neo4j (`duration.inSeconds`) regner på samme måde, og et API-tjek i produktionen
sammenligner de tre svar.

**Spørgsmål:** Hvorfor et view og ikke en kolonne? Hvad er forskellen på et view og et materialized view?

---

## 10. Skemamigrationer og datavalidering

**Problem:** skemaet skal kunne ændres sikkert i produktion.

**Hvor:** `apps/api/src/database/migrations/` (4 migrationer), `migration:check` i CI, `infra/deploy-on-server.sh`.

**Sådan virker det:** håndskrevne TypeORM-migrationer, aldrig `synchronize`. CI fejler, hvis entities og migrationer er
uenige. I produktion køres migrationer som `campus_migrator` efter en automatisk backup, i én transaktion. Validering sker
i tre lag: DTO'er afviser forkert input (400), services håndhæver forretningsregler (409), constraints er sidste lag.

**Spørgsmål:** Hvorfor ikke `synchronize`? Hvad gør du, hvis en migration fejler i produktion? (`docs/DEPLOYMENT.md`,
afsnit *Release*.)

---

## 11. MongoDB: dokumentdesign

**Problem:** samme bookingfunktion i en dokumentdatabase.

**Hvor:** `apps/api/src/nosql/mongo/mongo-documents.ts` (model), `mongo-bookings.service.ts` (`book`, `cancel`,
`progress`), indexes i `apps/api/src/migrator/load-mongo.ts`, `docs/ALTERNATIVES.md` afsnit 1–3.

**Sådan virker det:** `lessons` indeholder bookingerne som et array og lærerens navn som snapshot, plus `bookedCount`
(afledt). Kalenderen er derfor ét opslag uden join. `users` indlejrer elevprofilen. En booking er en transaktion
(kræver replica set): elevens dokument skrives først, så to samtidige bookinger fra samme elev giver write conflict, og
`withTransaction` prøver igen; derefter en betinget `updateOne` på lektionen (`bookedCount < capacity`), som er atomar på
dokumentniveau. Multikey-index på `bookings.studentId` finder en elevs bookinger.

**Demo:** MongoDB Compass → `lessons` → Aggregations: pipelines fra `docs/ALTERNATIVES.md` afsnit 3; `explain` viser
`IXSCAN`.

**Afvejninger:** hurtig læsning og fleksibelt skema, men ingen FK, regler i koden, og snapshots skal holdes ajour.

**Spørgsmål:** Hvorfor indlejre bookinger og ikke en collection for sig? Hvad sker der, hvis et dokument bliver for stort
(16 MB)? Hvordan sikrer du kapaciteten uden låse?

---

## 12. Neo4j: grafdesign

**Problem:** samme funktion i en grafdatabase, og spørgsmål om forbindelser.

**Hvor:** `apps/api/src/nosql/neo4j/neo4j-bookings.service.ts`, `apps/api/src/migrator/load-neo4j.ts` (constraints,
indexes), `docs/ALTERNATIVES.md` afsnit 1–3.

**Sådan virker det:** noder `User` med labels `Admin`, `Instructor`, `Student`, noder `Lesson` og `AiSummary`;
relationer `(:Instructor)-[:TEACHES]->(:Lesson)` og `(:Student)-[:BOOKED {id, status, bookedAt}]->(:Lesson)`. En booking
er én `executeWrite`-transaktion, der skriver en `_lock`-property på elev- og lektionsnoden i fast rækkefølge (samme idé
som `FOR UPDATE`) og derefter tjekker alle regler i ét mønster.

**Demo:** Neo4j Browser: 2-hop (klassekammerater på samme teorihold), 3-hop (hvilke andre lærere har Annas elever haft) og
`shortestPath` fra `docs/ALTERNATIVES.md`. Sammenlign med samme 3-hop som SQL med fem joins (samme afsnit).

**Afvejninger:** stier over flere led er naturlige og hurtige; aggregering over alt og hårde regler er svagere. Community
har kun én bruger (ingen RBAC).

**Spørgsmål:** Hvorfor er status en property på relationen? Hvornår er en graf bedre end joins? Hvorfor ikke Neo4j som
primær database? (Et bookingsystem er CRUD; slides nævner det som en typisk fejl.)

---

## 13. Migration mellem databaserne

**Problem:** data fra PostgreSQL skal over i MongoDB og Neo4j, korrekt og gentageligt.

**Hvor:** `apps/api/src/migrator/` – `extract.ts`, `transform.ts` (rene funktioner, unit-testet), `load-mongo.ts`,
`load-neo4j.ts`, `validate.ts`, `migrate-nosql.ts`. Proces i `docs/ALTERNATIVES.md` afsnit 5 og ADR-033.

**Sådan virker det:** udtræk som `campus_readonly` i én `REPEATABLE READ READ ONLY`-transaktion; transform til dokumenter og
grafelementer; load med indexes og constraints først, derefter fjernes det, der ikke længere findes (også relationer, hvis
et id nu peger på nye endepunkter), og så `replaceOne`/`MERGE` i bidder (idempotent). Til sidst 11 kontroller (antal pr.
type og status, `bookedCount`, stikprøve, lektioner uden lærer); afvigelse giver exit-kode 2.

**Demo:** `npm run nosql:migrate` → valideringstabellen. Under udviklingen fangede den 21 forkerte relationer i Neo4j.

**Afvejninger:** ingen distribueret transaktion mellem tre databaser; korrekthed sikres af idempotens og validering. I drift
ville løbende synkronisering kræve change data capture (fx fra WAL) frem for dual write.

**Spørgsmål:** Hvorfor REPEATABLE READ i udtrækket? Hvad betyder idempotent? Hvad gør du, hvis valideringen fejler?

---

## 14. Backup og restore

**Hvor:** `scripts/db-backup.sh`, `scripts/db-restore-test.sh`, backup før hver migration i `infra/deploy-on-server.sh`,
`docs/DEPLOYMENT.md`.

**Sådan virker det:** `pg_dump -Fc` tager en logisk, "hot" backup fra ét MVCC-snapshot, mens API'et kører. Restore-testen
gendanner den nyeste backup i en midlertidig database og sammenligner antal rækker med den levende database.

**Demo:** `bash scripts/db-backup.sh && bash scripts/db-restore-test.sh`.

**Afvejninger:** kan miste op til et døgns data (nattlig backup); point-in-time recovery med WAL-arkivering er næste
skridt. Backups skal også ligge uden for serveren.

**Spørgsmål:** Logisk vs. fysisk backup? Hvorfor skal en backup gendannes for at tælle?

---

## 15. Docker Compose (udvikling) og produktion på Hetzner

**Hvor:** `infra/docker-compose.yml` (udvikling), `infra/docker-compose.prod.yml`, `infra/Caddyfile`,
`.github/workflows/deploy.yml`, `infra/deploy-on-server.sh`, `docs/DEPLOYMENT.md`.

**Sådan virker det:** lokalt kører PostgreSQL 18, MongoDB 7 (replica set) og Neo4j 5 i containere med navngivne volumes,
porte kun på `127.0.0.1`. I produktion bygges API- og web-images i GitHub Actions til `linux/amd64`, hentes fra GHCR, og
`deploy-on-server.sh` tager backup, kører roller og migrationer og starter de nye containere. Caddy henter
Let's Encrypt-certifikater og er den eneste med åbne porte. Data ligger i volumes, som overlever et deploy.

**Demo:** `docker --context orbstack compose -f infra/docker-compose.yml ps`, `docker volume ls`,
`docker network inspect campus-booking_default`; produktionen: https://booking.campuskoreskole.dk og
`bash scripts/verify-production.sh`.

**Spørgsmål:** Forskellen på image, container og volume? Hvorfor ingen databaseport ud af serveren? Hvorfor selvhostet og
ikke en managed database? (Pris og læring; i drift med rigtige kunder ville managed være rigtigt.)

---

## 16. Realistiske testdata

**Hvor:** `apps/api/src/database/seed-data.ts` (deterministisk generator), `seed.ts`.

**Sådan virker det:** 164 brugere, ca. 1.870 lektioner, ca. 1.800 bookinger, ca. 810 evalueringer, ca. 185 syntetiske
AI-tekster (mærket `provider = 'fake'`). Data respekterer alle constraints og bookingregler. Samme dato giver samme data
(seeded PRNG), så dokumentation og demoer er stabile. Kun fiktive personer på `example.com`.

**Spørgsmål:** Hvordan sikrer du, at testdata er realistiske? Hvorfor deterministisk?

---

## 17. AI-data i domænemodellen

**Hvor:** `ai_student_summaries`, `apps/api/src/ai/`. AI kaldes uden for databasetransaktionen; resultatet gemmes med
udbyder, model og antal kildelektioner, så historikken kan spores. Slået fra i produktion; lokalt Ollama.

**Spørgsmål:** Hvorfor kaldes AI ikke inde i transaktionen? (Et langsomt eksternt kald må ikke holde låse.)

---

## 18. Sammenligning af queries (til eksamination)

| Spørgsmål | PostgreSQL | MongoDB | Neo4j |
| --- | --- | --- | --- |
| Ledige tider de næste 14 dage | `LessonsService.list` (join + lateral count) | `find` med `$expr: bookedCount < capacity` | `MATCH … OPTIONAL MATCH … count()` |
| Belægning pr. lærer pr. uge | `GROUP BY`, `FILTER` | `$group` med `$dateTrunc` | – |
| Progression | View med `FILTER` og `floor` | Pipeline med `$floor` | `sum(CASE …)` |
| Andre lærere for Annas elever | 5 joins (ALTERNATIVES 3) | Uhensigtsmæssigt | 3-hop mønster |

Alle queries står i `docs/ALTERNATIVES.md` afsnit 3, inkl. en CTE med window function i PostgreSQL.

---

## 19. Kun teori (perspektivering, ikke implementeret)

- **CAP og BASE:** bruges til at diskutere, hvordan MongoDB og Neo4j ville opføre sig i et cluster. Systemet kører med én
  node pr. database.
- **Replikering, read replicas og sharding:** ikke brugt. MongoDB er et replica set med én node, fordi transaktioner kræver
  det, ikke for tilgængelighed. Sharding-nøgle er kun diskuteret (`instructor._id`).
- **Redis og caching:** ikke brugt.
- **Point-in-time recovery, row level security, distribuerede transaktioner (XA, sagas):** kun diskuteret som alternativer.
- **Managed databaser (DBaaS):** fravalgt (ADR-008), diskuteret i `docs/DEPLOYMENT.md`.

---

## 20. Spørgsmålsbank (svar med henvisning til koden)

1. Vis, hvor dobbeltbooking forhindres, og hvad der sker, hvis to requests kommer samtidig.
2. Hvorfor låser du i en bestemt rækkefølge? Hvad ville der ske ellers?
3. Hvorfor er nogle regler constraints og andre i koden?
4. Forklar en `EXPLAIN ANALYZE`-plan fra `PERFORMANCE.md`.
5. Hvad kan `campus_app` ikke, og hvorfor?
6. Hvordan ser en booking ud i de tre databaser?
7. Hvordan ved du, at migratoren har kopieret korrekt?
8. Hvordan gendanner du produktionen efter en fejlet migration?
9. Hvad ville du ændre, hvis der kom 100 køreskoler på systemet? (Tenant-id, managed database, read replicas, connection
   pooling, keyset pagination.)
10. Hvad har du lært, og hvad ville du gøre anderledes?
