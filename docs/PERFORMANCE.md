# PERFORMANCE – indexanalyse med EXPLAIN og EXPLAIN ANALYZE

Kravet i projektbeskrivelsen er "query optimization with indexes – in places where you are using filtering". Her er alle
applikationens filtrerende queries målt, og hvert index er enten begrundet med en måling eller forkastet med en.
Metoden følger *Performance_Optimization.pdf* ("Project implementation", s. 52): find de hyppige queries, kør `EXPLAIN`,
se efter fuld scanning og mange læste rækker, tilføj eller fjern indexes, mål igen.

**Datasæt:** `docs/sql/perf/01-perf-data.sql` i en separat database, `campus_booking_perf`: 40 lærere, 6.000 elever,
334.080 lektioner over fire år og 266.975 bookinger (154 MB). Demo-databasen har kun ca. 2.400 lektioner. Ved den mængde
vælger planneren ofte en sekventiel scanning, fordi hele tabellen ligger i få sider, og så siger `EXPLAIN` ingenting.

**Gentag målingerne:** `bash scripts/perf-analysis.sh` (PostgreSQL 18 lokalt, output i `.verify/`). Analysen er lavet på
PostgreSQL 16 i Claudes testmiljø og gentaget på **PostgreSQL 18** (projektets version) på udviklerens Mac 2026-12-07.
Tabellerne viser begge. Tider afhænger af maskinen; det afgørende er planerne og forholdet mellem før og efter.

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

## Applikationens queries (efter optimering)

| # | Query (kode) | Plan (ens i PG 16 og 18) | PG 16 | PG 18 |
| --- | --- | --- | --- | --- |
| Q1 | Lektionskalender for elever, `LessonsService.list` | `Index Scan` på `IDX_lessons_starts_at` + `Index Only Scan` på `UQ_bookings_active_lesson_student` pr. lektion | 0,89 ms | 2,90 ms |
| Q2 | Lærerens skema, samme query med `instructorId` | `Index Scan` på `IDX_lessons_starts_at`, filter på lærer | 0,09 ms | 0,25 ms |
| Q3 | Elevens overlap i bookingtransaktionen, `BookingsService.hasOverlappingBooking` | `Bitmap Index Scan` på `IDX_bookings_student_id` + `PK_lessons` | 0,24 ms | 0,74 ms |
| Q4 | Elevens kommende køretimer, `BookingsService.countActiveDriving` | Som Q3 | 0,08 ms | 0,08 ms |
| Q5 | Fremskridt, viewet `student_progress` | `PK_users`, `PK_student_profiles`, `IDX_bookings_student_id`, `PK_lessons` | 0,38 ms | 2,54 ms |
| Q6 | Deltagere på en lektion, `LessonsService.participants` | `Index Scan` på `IDX_bookings_lesson_id` | 0,02 ms | 0,03 ms |

PG 18-tiderne er målt lige efter indlæsningen (kold cache, før autovacuum); de højere tider i Q1 og Q5 skyldes læsning fra
disk og heap fetches, ikke en anden plan.
| – | Seneste AI-opsummering pr. elev | `Index Scan Backward` på `IDX_ai_student_summaries_student_created` | < 0,1 ms |

Alle queries bruger index. Ingen læser hele tabellen.

## Eksperimenter

Fra `docs/sql/perf/03-experiments.sql`. Hvert eksperiment kører i `BEGIN … ROLLBACK`: DDL er transaktionel i Postgres,
så indexes, der fjernes eller oprettes til forsøget, er tilbage som før bagefter.

| # | Forsøg (pensum) | Uden | Med | Konklusion |
| --- | --- | --- | --- | --- |
| E1 | Lektioner de næste 14 dage uden og med `IDX_lessons_starts_at` (PERF s. 15) | `Parallel Seq Scan`, 330.879 rækker frasorteret: 18,6 ms (PG 16), 29,2 ms (PG 18) | `Index Scan`: 0,10 ms (PG 16), 0,02 ms (PG 18) | Indexet giver 190–1.400 gange hurtigere svar. O(n) mod O(log n) |
| E2 | Funktion på den indekserede kolonne: `date(starts_at …) = …` mod et interval (PERF s. 24–26) | PG 16 scanner hele indexet (33,7 ms); PG 18 vælger `Parallel Seq Scan` (47,6 ms) | Interval på kolonnen: 0,06–0,08 ms | Isolér kolonnen. Derfor sammenligner koden altid `starts_at >= $1 AND starts_at < $2` |
| E3 | Index på `status` alene (lav kardinalitet, PERF s. 49) | – | `completed` (75 % af rækkerne): PG 18 **ignorerer indexet** og vælger `Parallel Seq Scan` (18,6 ms); PG 16 brugte en `Index Only Scan` (19 ms). `cancelled` (0 rækker): indexet bruges, 0,02–0,04 ms | Præcis slidets pointe: ved lav selektivitet er en fuld scanning lige så billig, og planneren springer indexet over. Ikke oprettet; partial indexes løser behovet |
| E4 | Lærerens skema over 365 dage: `starts_at` mod composite `(instructor_id, starts_at)` (PERF s. 21–23) | 81.432 rækker frasorteret, 5,7 ms | 2,5 ms | Composite er hurtigere, men planneren vælger det ikke selv, fordi `starts_at` har korrelation 1 med den fysiske rækkefølge. Bekræftet i PG 18: `starts_at`-indexet vælges, selv når composite findes. Se "Index ikke oprettet" |
| E4b | Forkert kolonnerækkefølge `(starts_at, instructor_id)` | – | Bruges ikke | Ligheds-kolonnen skal stå før interval-kolonnen |
| E5 | Partial index `(student_id) WHERE status = 'booked'` (PERF s. 51) | 0,10 ms, 2,3 MB | 0,10 ms, 0,6 MB | Samme tid ved ca. 40 bookinger pr. elev. Ikke oprettet |
| E6 | Q1 med `count(*) OVER ()` til at give et total | 13,7 ms, 12.351 sider | Uden total, `LIMIT` + 1: 0,45 ms | Et total tvinger hele perioden igennem, før `LIMIT` kan stoppe. API'et svarer nu `hasMore` i stedet for `total` |
| E7 | Q1 før og efter `VACUUM` | 2.570 heap fetches | 0 heap fetches, 13,7 → 5,7 ms | Index-only scan kræver et opdateret visibility map. Autovacuum klarer det i drift |

## Beslutninger

**Indexes, der beholdes** (oprettet i `InitialSchema`, nu begrundet med målinger):

| Index | Begrundelse |
| --- | --- |
| `IDX_lessons_starts_at` | Alle kalenderqueries filtrerer og sorterer på tid. E1: 190 gange hurtigere. `ORDER BY starts_at` læses direkte fra indexet uden sortering |
| `UQ_bookings_active_lesson_student` (partial, unique) | Integritet (ADR-007) og samtidig et covering index for "optagne pladser" i Q1: `Index Only Scan` |
| `IDX_bookings_student_id` | Q3, Q4 og Q5. Alle elevens bookinger uanset status |
| `IDX_bookings_lesson_id` | Q6 (alle statusser). Det partial unique index dækker kun aktive bookinger, så det er ikke redundant |
| `EXCL_lessons_instructor_no_overlap` (GiST) | Integritet. Planneren bruger det ikke til opslag på lærer |
| `IDX_ai_student_summaries_student_created` | Nyeste opsummering pr. elev; læses baglæns for `ORDER BY created_at DESC` |

**Index ikke oprettet:**
- `(instructor_id, starts_at)`: 2,5 gange hurtigere i E4, når det bruges, men planneren foretrækker `starts_at`-indexet, fordi
  tabellen fysisk ligger i tidsrækkefølge. Et index, der ikke bruges, koster plads og skrivetid for ingenting (PERF s. 49:
  over-indexing). Det oprettes, hvis lærerens skema bliver en flaskehals, og effekten skal så måles med `pg_stat_user_indexes.idx_scan`.
- FK-index på `lessons.instructor_id`: Postgres opretter ikke indexes på foreign keys automatisk (MySQL/InnoDB gør). Indexet
  bruges, når en lærer slettes, til at tjekke `ON DELETE RESTRICT`. Domænet sletter aldrig brugere (deaktivering, ADR-021),
  og app-loginnet har ikke `DELETE` (ADR-028), så tjekket køres aldrig.
- `(student_id) WHERE status = 'booked'`: ingen målbar forskel (E5).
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
