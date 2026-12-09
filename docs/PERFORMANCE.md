# PERFORMANCE – indexanalyse med EXPLAIN og EXPLAIN ANALYZE

Kravet i projektbeskrivelsen er "query optimization with indexes – in places where you are using filtering". Her er alle
applikationens filtrerende queries målt, og hvert index er enten begrundet med en måling eller forkastet med en.
Metoden følger *Performance_Optimization.pdf* ("Project implementation", s. 52): find de hyppige queries, kør `EXPLAIN`,
se efter fuld scanning og mange læste rækker, tilføj eller fjern indexes, mål igen.

## Målingen 2026-12-09 (gældende)

Gentaget efter skiftet fra 45- til 90-minutters køretider (ADR-036), på den færdige Databaser 2-kode (`main`, branch
`docs/perf-90min`). Rå resultater: `docs/perf/2026-12-09-pg18/` (alle planer, `times.tsv`, `summary.md`, `facts.txt`).

| | |
| --- | --- |
| Database | **PostgreSQL 18.7** (Debian 18.7-1.pgdg13+5, aarch64) i Docker Compose (OrbStack), separat database `campus_booking_perf` |
| Maskine | MacBook Air M1 (MacBookAir10,1), 8 GB RAM, macOS 15.7.3; Docker 29.8.2 med 8 CPU'er og 3,9 GB til containere |
| Indstillinger | Standard: `shared_buffers` 128 MB, `work_mem` 4 MB, `random_page_cost` 4, `jit` on, 2 parallelle workers pr. gather |
| Datasæt | `docs/sql/perf/01-perf-data.sql`, fast random seed: **76 kørelærere, 6.000 elever (6.076 brugere), 333.640 lektioner, 291.293 bookinger**, 165 MB, 11.12.2023–08.12.2027 |
| Lektioner | 332.597 køretimer à **90 minutter** (gennemsnitlig varighed 90 min i alle ni grupper af status og gear) og 1.043 teorihold à 120 minutter; 3.157 planlagte køretimer de næste 14 dage |
| Bookinger | 194.049 gennemført, 69.565 booket, 16.877 afbestilt, 10.802 udeblevet |
| Kørsler | 1 første kørsel lige efter indlæsningen, derefter `VACUUM (ANALYZE)`, 1 opvarmningskørsel (tælles ikke) og **5 varme kørsler** |

Antallet af lektioner er valgt, så det svarer til det tidligere datasæt (334.080 lektioner à 45 minutter), og målingerne
kan sammenlignes. Rækketallene er optalt med `count(*)`; `pg_stat_user_tables.n_live_tup` viste 320.686 bookinger, men
det er kun planlæggerens estimat efter `ANALYZE` (`00-facts.sql` tæller nu præcist og viser også korteste og længste
varighed pr. lektionstype).

**Gentag målingerne:** `bash scripts/perf-analysis.sh` (antal varme kørsler: `PERF_RUNS`). Tider afhænger af maskinen;
det afgørende er planerne og forholdet mellem før og efter.

### Er den første måling kold?

Nej. Den første kørsel kommer lige efter indlæsningen, og sidelæsningerne i planerne viser næsten kun `shared hit`: i alle
de første kørsels queries er der i alt 22 linjer med `read=`, typisk 1–3 sider. Siderne ligger altså stadig i
PostgreSQLs buffer (og i styresystemets cache) fra indlæsningen. En reelt kold måling kræver, at containeren
genstartes og styresystemets cache tømmes. Det, der adskiller den første kørsel fra de varme, er **visibility map og hint
bits**: før `VACUUM` skal en index-only scan slå op i tabellen for hver række (`Heap Fetches`: Q1 144 → 0, E6a 2.676 → 0),
og den første læsning af nye rækker sætter hint bits (`dirtied`). Tallet kaldes derfor "første kørsel (før VACUUM)",
ikke "kold". Den varme median er det mest retvisende tal for drift, hvor autovacuum holder visibility map opdateret.

## Sådan læses en plan

`EXPLAIN` viser planen og den estimerede pris (`cost=opstart..total`, i planner-enheder). `EXPLAIN ANALYZE` udfører
queryen og viser den faktiske tid og antal rækker. `BUFFERS` viser, hvor mange 8 kB-sider der er læst (`hit` = fra
hukommelsen, `read` = fra disk). Det svarer til MySQL's `EXPLAIN` og `Last_Query_Cost` i slidesene, men Postgres viser
også, om estimatet holdt.

| Node i planen | Betydning |
| --- | --- |
| `Seq Scan` | Hele tabellen læses (MySQL: `type: ALL`) |
| `Index Scan` | B-tree'et bruges til at finde rækkerne, og hver række hentes i tabellen (heap) |
| `Index Only Scan` | Svaret står i selve indexet; tabellen læses ikke (covering index) |
| `Bitmap Index/Heap Scan` | Indexet bruges til at samle en liste over sider, som derefter læses i rækkefølge |
| `Rows Removed by Filter` | Rækker, der blev læst og smidt væk: et tegn på et index, der mangler eller ikke passer |

## Applikationens queries

Tider i ms med tre decimaler. Varm = 5 kørsler efter `VACUUM (ANALYZE)`. Planerne var ens i alle kørsler.

| # | Query (kode) | Plan | 1. kørsel | Varm min | Varm median | Varm maks |
| --- | --- | --- | --- | --- | --- | --- |
| Q1 | Ledige lektioner, alle typer, 14 dage, side 1 (`LessonsService.list`, `LIMIT 20 + 1`) | `Index Scan` på `IDX_lessons_starts_at` + `Index Only Scan` på `UQ_bookings_active_lesson_student` pr. lektion | 1,907 | 0,937 | 1,265 | 1,512 |
| Q1b | Elevappens liste: køretimer, manuelt gear, 14 dage, `LIMIT 100 + 1` | Som Q1 | 2,242 | 1,513 | 2,055 | 6,816 |
| Q2 | Kørelærerens skema (`instructorId`) | `Index Scan` på `IDX_lessons_starts_at`, filter på lærer | 0,170 | 0,143 | 0,196 | 0,834 |
| Q3 | Elevens overlap i bookingtransaktionen (`hasOverlappingBooking`, 90 min) | `Bitmap Index Scan` på `IDX_bookings_student_id` + `PK_lessons` | 0,597 | 0,412 | 0,465 | 0,851 |
| Q4 | Elevens kommende køretimer (`countActiveDriving`) | Som Q3 | 0,090 | 0,060 | 0,076 | 0,110 |
| Q5 | Fremskridt, viewet `student_progress` (enheder à 45 min) | `PK_users`, `PK_student_profiles`, `IDX_bookings_student_id`, `PK_lessons` | 0,765 | 0,633 | 0,683 | 1,040 |
| Q6 | Deltagere på en lektion (`participants`) | `Index Scan` på `IDX_bookings_lesson_id` | 0,029 | 0,022 | 0,030 | 0,043 |
| Q7 | Personalekalender, én kørelærer, 7 dage (`calendar`, `json_agg`) | `IDX_lessons_starts_at`, `IDX_bookings_lesson_id`, `PK_users` | 0,507 | 0,399 | 0,545 | 0,708 |
| Q7b | Personalekalender, alle 76 kørelærere, 7 dage (admin) | `Seq Scan` på `bookings` (274.416 rækker) + hash join | 49,424 | 49,982 | 51,421 | 55,922 |

Alle elevens og kørelærerens queries bruger index og ligger under 2,1 ms i median. Q7b er den eneste med fuld scanning:
ved 1.573 lektioner vurderer planneren, at én sekventiel læsning af `bookings` er billigere end 1.573 opslag i
`IDX_bookings_lesson_id`. Den er ny siden den første analyse (ADR-036) og vises kun for administratoren. Med køreskolens
reelle antal kørelærere er der langt færre lektioner pr. uge. Den er ikke ændret (Databaser 2-versionen er låst), men er
en kendt begrænsning; en mulig forbedring er at hente deltagerne pr. lektion med `LATERAL` eller et lavere
`random_page_cost` på SSD, målt med samme script.

## Eksperimenter

Fra `docs/sql/perf/03-experiments.sql`. Hvert eksperiment, der ændrer et index, kører i `BEGIN … ROLLBACK`: DDL er
transaktionel i Postgres, så indexes, der fjernes eller oprettes til forsøget, er tilbage som før bagefter.

### E1 – opslag af lektioner uden og med index (PERF s. 15)

`SELECT id FROM lessons WHERE starts_at >= now() AND starts_at < now() + 14 dage AND status = 'scheduled' ORDER BY starts_at LIMIT 20`

| | Plan | Sider (varm) | 1. kørsel | Varm min | Varm median | Varm maks |
| --- | --- | --- | --- | --- | --- | --- |
| E1a uden `IDX_lessons_starts_at` | `Parallel Seq Scan` (2 workers) + top-N sort; 3 × 110.158 = ca. 330.000 rækker frasorteret | 5.137 | 13,762 | 16,768 | 19,990 | 27,671 |
| E1b med index | `Index Scan` på `IDX_lessons_starts_at`; stopper efter 20 rækker | 4 | 0,022 | 0,025 | 0,029 | 0,030 |

Indexet gør opslaget ca. **690 gange hurtigere** (median 19,990 mod 0,029 ms) og læser 4 sider i stedet for 5.137.
Uden index skal hele tabellen læses og sorteres (O(n)); med index findes starten af intervallet i B-træet (O(log n)), og
rækkerne kommer allerede i `starts_at`-rækkefølge, så `LIMIT` kan stoppe efter 20.

### E6 – totaloptælling mod LIMIT + 1 (ADR-029)

Lektionslisten for elever (som Q1), én gang med et total via `count(*) OVER ()` (den tidligere API-form med `total`) og
én gang med `LIMIT 20 + 1`, som API'et bruger nu (`hasMore`).

| | Lektioner behandlet | Sider (varm) | Heap fetches 1. → varm | 1. kørsel | Varm min | Varm median | Varm maks |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E6a med total | 3.167 (hele perioden) | 9.576 | 2.676 → 0 | 6,012 | 5,904 | 7,839 | 19,178 |
| E6b `LIMIT + 1` | 169 | 514 | 144 → 0 | 0,372 | 0,326 | 0,444 | 1,040 |

Et total tvinger databasen til at tælle optagne pladser for alle 3.167 lektioner i perioden, før `LIMIT` kan bruges
(`WindowAgg` over hele resultatet). Med `LIMIT + 1` stopper planen, når 21 ledige lektioner er fundet. Det er ca.
**18 gange hurtigere** i median og læser 18 gange færre sider. Forbedringen kommer fra queryen, ikke fra et index.

### Øvrige forsøg

| # | Forsøg (pensum) | Resultat (varm median, ms) | Konklusion |
| --- | --- | --- | --- |
| E2 | Funktion på den indekserede kolonne, `date(starts_at …) = …`, mod et interval (PERF s. 24–26) | Funktion: `Parallel Index Only Scan` over hele indexet, 44,574. Interval: `Index Only Scan` af én dag, 0,060 | Isolér kolonnen. Koden sammenligner altid `starts_at >= $1 AND starts_at < $2` |
| E3 | Index på `status` alene (lav kardinalitet, PERF s. 49) | `completed` (73 % af rækkerne): 1. kørsel `Parallel Seq Scan` 17,238; efter `VACUUM` vælges indexet som `Index Only Scan`, men median 15,404 (ingen gevinst). `cancelled` (4.821 rækker): 0,520 | Ved lav selektivitet er indexet ikke bedre end fuld scanning. Ikke oprettet |
| E4 | Lærerens skema over 92 dage: `starts_at` mod composite `(instructor_id, starts_at)` (PERF s. 21–23) | Kun `starts_at`: 0,639. Composite valgt af planneren i 1. kørsel og 4 af 5 varme kørsler: 0,148. Composite tvunget: 0,054. Forkert rækkefølge `(starts_at, instructor_id)`: 0,526 | Composite er ca. 4 gange hurtigere og vælges nu af planneren (i 45-minutters-datasættet gjorde den ikke). Ligheds-kolonnen skal stå før interval-kolonnen. Ikke oprettet: gevinsten er under 1 ms på en sjælden query |
| E5 | Partial index `(student_id) WHERE status = 'booked'` (PERF s. 51) | Fuldt index 0,916 (2.376 kB); partial 0,174 (680 kB) | Målbart hurtigere og 3,5 gange mindre, men under 1 ms. Ikke oprettet: `IDX_bookings_student_id` skal alligevel findes til Q3 og Q5 (alle statusser), så partial-indexet ville være et ekstra index |

## Sammenligning med den første måling (2026-12-07, 45-minutters køretider)

Den første måling var én kørsel pr. query lige efter indlæsningen på PostgreSQL 18 (og PG 16). Den sammenlignes derfor med
den nye første kørsel; den varme median står ved siden af.

| # | 7.12 (45 min, 1 kørsel) | 9.12 1. kørsel | 9.12 varm median | Plan |
| --- | --- | --- | --- | --- |
| Q1 | 2,90 | 1,907 | 1,265 | Uændret |
| Q2 | 0,25 | 0,170 | 0,196 | Uændret |
| Q3 | 0,74 | 0,597 | 0,465 | Uændret |
| Q4 | 0,08 | 0,090 | 0,076 | Uændret |
| Q5 | 2,54 | 0,765 | 0,683 | Uændret |
| Q6 | 0,03 | 0,029 | 0,030 | Uændret |
| E1 uden / med index | 29,2 / 0,02 | 13,762 / 0,022 | 19,990 / 0,029 | Uændret |
| E2 funktion / interval | 47,6 / 0,06–0,08 | 40,589 / 0,079 | 44,574 / 0,060 | Funktion: nu `Parallel Index Only Scan` i stedet for `Parallel Seq Scan` |
| E6 total / `LIMIT + 1` | 13,7 / 0,45 | 6,012 / 0,372 | 7,839 / 0,444 | Uændret |

Konklusionerne holder med 90-minutters køretider: de samme indexes bruges, og forholdene er af samme størrelsesorden.
Forskellene i tid skyldes især, at den gamle måling var én enkelt kørsel; nye observationer er E3 og E4 (planneren vælger
nu indexet efter `VACUUM`) og Q7b, som ikke var med før.

## Beslutninger

**Indexes, der beholdes:**

| Index | Begrundelse |
| --- | --- |
| `IDX_lessons_starts_at` | Alle kalenderqueries filtrerer og sorterer på tid. E1: ca. 690 gange hurtigere. `ORDER BY starts_at` læses direkte fra indexet uden sortering |
| `UQ_bookings_active_lesson_student` (partial, unique) | Integritet (ADR-007) og samtidig et covering index for "optagne pladser" i Q1: `Index Only Scan` |
| `IDX_bookings_student_id` | Q3, Q4 og Q5. Alle elevens bookinger uanset status |
| `IDX_bookings_lesson_id` | Q6 og Q7 (alle statusser). Det partial unique index dækker kun aktive bookinger, så det er ikke redundant |
| `EXCL_lessons_instructor_no_overlap` (GiST) | Integritet. Planneren bruger det ikke til opslag på lærer |
| `IDX_ai_student_summaries_student_created` | Nyeste opsummering pr. elev; læses baglæns for `ORDER BY created_at DESC` |

**Index ikke oprettet:**
- `(instructor_id, starts_at)`: ca. 4 gange hurtigere i E4 og nu valgt af planneren, men gevinsten er under 1 ms på en
  sjælden query, og hvert index koster plads og skrivetid (PERF s. 49: over-indexing). Oprettes, hvis lærerens skema
  bliver en flaskehals, og effekten måles med `pg_stat_user_indexes.idx_scan`.
- FK-index på `lessons.instructor_id`: Postgres opretter ikke indexes på foreign keys automatisk (MySQL/InnoDB gør). Indexet
  bruges, når en lærer slettes, til at tjekke `ON DELETE RESTRICT`. Domænet sletter aldrig brugere (deaktivering, ADR-021),
  og app-loginnet har ikke `DELETE` (ADR-028), så tjekket køres aldrig.
- `(student_id) WHERE status = 'booked'`: hurtigere i E5, men under 1 ms og et ekstra index ved siden af det fulde.
- Index på `status`: lav kardinalitet (E3).

**Query-omskrivning:** E6 førte til, at listen returnerer `hasMore` i stedet for `total` (ADR-029). Det er den største
enkeltforbedring i analysen, og den kom fra queryen, ikke fra et index.

## Postgres og MySQL

| | MySQL / InnoDB (undervisningen) | PostgreSQL (projektet) |
| --- | --- | --- |
| Tabelorganisering | Clustered index på primærnøglen | Heap. Alle indexes er sekundære og peger på en fysisk placering (`ctid`) |
| Prefix index | `INDEX (last_name(5))` | Findes ikke; expression index (`left(last_name, 5)`) |
| Fulltext | `FULLTEXT` + `MATCH … AGAINST` | `tsvector` + GIN-index |
| Partial index | Findes ikke | `WHERE`-betingelse på indexet |
| Covering index | Alle kolonner i indexet | Kolonner i indexet eller `INCLUDE (…)` |
| Plan | `EXPLAIN` (estimat), `EXPLAIN ANALYZE` (8.0.18+) | `EXPLAIN (ANALYZE, BUFFERS)` |
| Skrivepris | Hver index opdateres ved `INSERT` | Samme. Desuden HOT-opdateringer, når ingen indekseret kolonne ændres |

## MongoDB og Neo4j

Indexes i de to andre databaser oprettes af migratoren og er beskrevet i `ALTERNATIVES.md`: MongoDB med
`explain("executionStats")` (MONGO s. 25, PERF s. 41–47) og Neo4j med `PROFILE` (PERF s. 48).
