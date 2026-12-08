# CURRICULUM – pensum, eksamenskrav og implementering (Databaser 2)

Denne fil binder undervisningsmaterialet i *Databaser 2* (KEA 9941202, efterår 2026) sammen med eksamenskravene og
de konkrete løsninger i campus-booking. Hver løsning skal kunne føres tilbage til et slide, en øvelse eller en
begrundet afvigelse. Statusfelter vedligeholdes i `REQUIREMENTS.md`, afsnit *Databaser 2*.

**Undervisningsmateriale** (forkortelser bruges i resten af filen):

| Kode | Materiale |
| --- | --- |
| INTRO | `Introduction.pdf` – kursusforløb, semesterprojekt, "One System – Three Databases", migration flow, AI + databaser |
| TX | `Transactions_and_concurrency.pdf` + `Exercises/Transactions Exercises.pdf` + `transactions_sql_scripts/` |
| PERF | `Performance_Optimization.pdf` + `Exercises-2/Indexes Exercises.pdf` + `optimization_sql_scripts/` |
| SEC | `Database_Security.pdf` |
| NOSQL | `NoSQL_Lecture.pdf` |
| MONGO | `MongoDB.pdf` (dag 1) + `MongoDB_Dag2.pptx` (replica sets, sharding, geospatial, GridFS) |
| GRAPH | `Graph_Databases_and_Neo4j.pdf` |
| REDIS | `Redis_Dag_1.pdf` |
| DOCKER | `docker_containers.txt` |
| PROJ | `Databases2 - Project.docx` (projektbeskrivelsen) |
| KEA | Kursuskatalog 9941202: læringsmål og eksamensform |

## 1. Eksamenskrav og hvor de afviger

PROJ og INTRO beskriver projektet forskelligt. Projektet opfylder begge, hvor det er muligt:

| Emne | PROJ | INTRO (s. 23–29) | Vores løsning |
| --- | --- | --- | --- |
| Testdata | ≥ 20 rækker pr. entitet | ≥ 100 pr. entitet, kun genereret til den relationelle database; de andre seedes af migratoren | ≥ 100 pr. entitet i Postgres; MongoDB og Neo4j fyldes af migratoren |
| Andre databaser | Design for 2 andre teknologier, eksempelqueries, beskrevet migrationsproces | Samme funktionalitet i relationel, dokument og graf + migrator-applikation | Begge: design og sammenligning i `ALTERNATIVES.md` + implementerede endpoints og migrator |
| AI | – | AI-genererede data gemmes som en del af domænemodellen | Opsummering af elevforløb i `ai_student_summaries` |
| Sikkerhed | Hashing, SQL injection, admin-konto, app-konto med mindste rettigheder | Authentication, authorization, inputvalidering | Begge |
| Miljøer | Udvikling i Docker Compose, produktion i skyen | Docker Compose, cloud (managed services) | Compose lokalt, Hetzner i produktion (selvhostet; fravalg af DBaaS begrundet i ADR) |
| Eksamen | – | Præsentation + spørgsmål | KEA: synopsis 3–5 sider + 30 min mundtlig |

## 2. Læringsmål (KEA) og hvor de demonstreres

| Læringsmål | Demonstreres i |
| --- | --- |
| Viden: avancerede databasearkitekturer | Relationel + dokument + graf for samme domæne (`ALTERNATIVES.md`), modulær monolit (`ARCHITECTURE.md`) |
| Viden: strategier for datamigrering | Skemamigrations (TypeORM), migrator Postgres → MongoDB/Neo4j, expand/contract (`DATABASE.md`) |
| Viden: databaser og cloud-infrastruktur | Hetzner, Docker-netværk, DB ikke eksponeret, backup uden for serveren (ADR-008, ADR-026) |
| Viden: designvalg og deres betydning for skalerbarhed, sikkerhed og vedligehold | ADR'er med alternativer; `PERFORMANCE.md`; synopsen |
| Færdigheder: integritet, transaktioner, sikkerhed, performance | Constraints, bookingtransaktion, roller, indexanalyse |
| Færdigheder: vurdere og begrunde en databasearkitektur | ADR-004, sammenligningen i `ALTERNATIVES.md` |
| Færdigheder: dokumentere og kvalitetssikre databaseudvikling | Migrations i Git, `migration:check` i CI, e2e-tests mod rigtig database |
| Kompetencer: helhed mellem backend, frontend og database | API-lag, DTO'er, fejlkoder fra database til klient |
| Kompetencer: kritisk vurdering af bæredygtighed, skalerbarhed og sikkerhed | Synopsens refleksion, kendte mangler i ADR'erne |

## 3. Emne for emne

Hver tabel: hvad undervisningen lærer → hvor vi bruger det → hvor vi bevidst afviger, og hvorfor.

### 3.1 Databasedesign og backend-integration (INTRO s. 13–16)

| Pensum | Implementering | Afvigelse og begrundelse |
| --- | --- | --- |
| Krav → konceptuel → logisk → fysisk model | ER-diagram og 3NF i `DATABASE.md`, migration `InitialSchema` | – |
| ORM vs native SQL ("choose the right tool") | TypeORM til CRUD; parameteriseret native SQL til tidsintervaller (`tstzrange &&`), som ORM'en ikke kan udtrykke | – |
| Data access layer (repository/DAO) | `EntityManager`/repositories i services; egne repositories for MongoDB og Neo4j | TypeORM's `EntityManager` er selv et repository og en unit of work, så der er ikke lagt et ekstra lag over Postgres |
| DTO-pattern og mapping | Input-DTO'er med validering; response-DTO'er for lektioner og fremskridt | – |
| Skemaevolution med migrations | Kun migrations, aldrig `synchronize` (ADR-022) | – |
| Integrationstests mod rigtig database | Jest + Supertest mod `campus_booking_test` (ADR-019) | – |

### 3.2 Transaktioner og samtidighed (TX)

| Pensum | Implementering | Afvigelse og begrundelse |
| --- | --- | --- |
| ACID, transaktion som én arbejdsenhed (s. 5–8) | `BookingsService.book/cancel`, `LessonsService.complete` | – |
| Rollback sker ikke automatisk i MySQL (s. 10–12) | TypeORM `transaction()` ruller tilbage ved exception; i Postgres er en fejlet transaktion "aborted" indtil `ROLLBACK` | Postgres-adfærd forklares i `DATABASE.md` |
| Lost update, dirty read, non-repeatable read, phantom read (s. 16–22) | Demo-scripts i `docs/sql/` mod vores egne tabeller | Postgres: `READ UNCOMMITTED` = `READ COMMITTED`; `REPEATABLE READ` forhindrer også phantoms |
| Isolationsniveauer og deres pris (s. 23–26) | `READ COMMITTED` + rækkelåse; `SERIALIZABLE` fravalgt (ADR-016) | MySQL's standard er `REPEATABLE READ`, Postgres' er `READ COMMITTED` |
| Låse `FOR SHARE` / `FOR UPDATE` (s. 27, `locks.sql`) | `SELECT … FOR UPDATE` på elev og lektion | – |
| Deadlocks og "avoid reverse order" (s. 29–30) | Fast låserækkefølge elev → lektion; `lock_timeout` på app-rollen | – |
| Transaktion i servicelaget, ikke controller eller repository (s. 32–33) | Alle transaktioner i services | – |
| Ingen eksterne kald i transaktioner (s. 40, 44) | AI-kaldet ligger uden for transaktionen; kun resultatet gemmes | – |
| MongoDB: atomar på ét dokument, multi-document transaktioner (s. 38) | Booking i MongoDB: betinget `updateOne` + session-transaktion på replica set | – |
| Neo4j-transaktioner (s. 39) | `executeWrite` med låse på elev- og lektionsnoder | – |
| Saga i distribuerede systemer (s. 42–44) | Migratoren skriver til flere databaser uden fælles transaktion: idempotent upsert + validering i stedet | Beskrevet i `ALTERNATIVES.md` |
| Øvelse 9: transaktion, når flere tabeller ændres | "Markér gennemført": `lessons` + `bookings` i én transaktion | – |

### 3.3 Performance og indexes (PERF)

| Pensum | Implementering | Afvigelse og begrundelse |
| --- | --- | --- |
| B-tree/B+tree, O(log n) vs O(n) (s. 4–13) | Alle B-tree-indexes; målinger i `PERFORMANCE.md` | Postgres gemmer tabeller som heap; alle indexes er sekundære (InnoDB: clustered PK) |
| `EXPLAIN` og query cost (s. 15, 32–34) | `EXPLAIN` og `EXPLAIN (ANALYZE, BUFFERS)` før/efter | MySQL `Last_Query_Cost` svarer til Postgres' `cost=` |
| Composite index og kolonnerækkefølge (s. 21–23) | `(type, starts_at)`-index til lektionslisten | – |
| Covering index (s. 30) | `INCLUDE`-kolonner, så listen kan læses fra indexet | – |
| Prefix index (s. 17) | Ikke brugt | Postgres har ikke prefix-indexes; der søges ikke på tekstpræfikser |
| Fulltext (s. 18–20) | Ikke brugt | Ingen fritekstsøgning i domænet; Postgres' svar ville være `tsvector` + GIN |
| Ignorerede indexes, isoler kolonnen (s. 24–26) | Queries sammenligner kolonnen direkte (`starts_at >= $1`) | – |
| Indexes til sortering (s. 27–29) | `ORDER BY starts_at` dækkes af indexet | – |
| Partial (filtered) index (diskussion s. 51) | `UQ_bookings_active_lesson_student`, partial index på aktive bookinger | Postgres-feature, ikke i MySQL |
| Lav kardinalitet, over-indexing (s. 49) | Intet index på `status` alene | – |
| CQRS (s. 40) | Ikke brugt | Ingen forskel i belastning mellem læsning og skrivning, der kræver det |
| MongoDB-indexes og `explain("executionStats")` (s. 41–47) | Indexes oprettes af migratoren; `explain` vises i `ALTERNATIVES.md` | – |
| Neo4j-indexes (s. 48) | Unikheds-constraints og index på `Lesson.startsAt` | – |
| Pagination (INTRO s. 23: "no endpoints returning unlimited data") | `page` og `limit` (max 100) på lister | – |

### 3.4 Sikkerhed (SEC)

| Pensum | Implementering | Afvigelse og begrundelse |
| --- | --- | --- |
| CIA (s. 2) | Fortrolighed: roller og hashing. Integritet: constraints. Tilgængelighed: backup | – |
| Backup: full/differential/incremental, cold/hot, logisk; "a backup that was never restored is not a backup" (s. 6–8) | `pg_dump` (logisk, hot, konsistent via MVCC-snapshot) + gendannelsestest | Postgres' hot backup er konsistent, modsat slidets advarsel |
| Kryptering at rest og in transit (s. 11–13) | HTTPS til API'et; databasen forlader ikke Docker-netværket | Ingen kolonnekryptering: ingen data, der kræver det |
| Password hashing med bcrypt/scrypt/Argon2 (s. 14) | bcrypt, cost 12 (ADR-005) | – |
| Auditing med triggers (s. 15–17) | Kendt mangel, evt. senere | Prioriteret lavere end roller og migrator |
| Brugere, privileges, least privilege, roller (s. 18–24) | `campus` (admin), `campus_migrator`, `campus_app`, `campus_readonly` | – |
| SQL injection og placeholders (s. 28–34) | `$1`-parametre, TypeORM-binding; node-postgres tillader ét statement pr. parametriseret query | – |
| Brug af views (s. 35) | `student_progress`-view | – |
| MongoDB-sikkerhed: access control, brugere (s. 37) | Root-admin + `campus_app` (readWrite) + `campus_migrator` | – |
| Neo4j-sikkerhed: RBAC (s. 38) | Én bruger | RBAC kræver Neo4j Enterprise; Community har ingen roller |
| Cloud-sikkerhed: ikke offentlig DB, firewall, least privilege (s. 39) | DB-porte ikke eksponeret på Hetzner, UFW 22/80/443 | – |
| "Think like an attacker" (s. 40) | Trusselsanalyse i `SECURITY.md` | – |

### 3.5 NoSQL, MongoDB, Neo4j, Redis (NOSQL, MONGO, GRAPH, REDIS)

| Pensum | Implementering | Afvigelse og begrundelse |
| --- | --- | --- |
| Valg af databasetype efter problemet (INTRO s. 5, GRAPH s. 35) | Postgres som primær; begrundelse i ADR-004 og `ALTERNATIVES.md` | – |
| Dokumentmodel: embedding vs references, denormalisering (NOSQL s. 24–29) | `lessons` indlejrer bookinger (begrænset af `capacity`); `users` indlejrer elevprofil | – |
| Mangler referentiel integritet (NOSQL s. 27) | Integritet tjekkes i servicen og af migratorens validering | – |
| CAP og ACID vs BASE (NOSQL s. 48–51, MONGO s. 3–4, REDIS s. 4–9) | Diskuteret i `ALTERNATIVES.md` og synopsen | – |
| Replica sets (MONGO dag 2) | MongoDB kører som replica set med én node, fordi multi-document transaktioner kræver det | Ikke flere noder: ingen gevinst lokalt |
| Sharding (MONGO dag 2, NOSQL s. 6–7) | Ikke brugt; shard-nøgle diskuteret | Datamængden kræver det ikke |
| Graf: noder, labels, relationer med properties, Cypher (GRAPH s. 17–29) | `Student`, `Instructor`, `Lesson`; `BOOKED` som relation med properties | – |
| ERD → graf-øvelsen (GRAPH s. 30) | Booking-tabellen bliver en relation med properties | – |
| Typiske fejl i grafmodellering (GRAPH s. 32) | Status og tider er properties, ikke noder | – |
| Redis: key-value, TTL, cache (REDIS, NOSQL s. 32–34) | Ikke implementeret | Diskuteret som mulig cache og rate limiting på login |
| Wide-column, search, time series, vector (NOSQL s. 35–47) | Ikke brugt | Domænet har ikke de behov |
| Polyglot persistence (NOSQL s. 58) | Én API med tre databaser | – |
| Migration mellem databasetyper (INTRO s. 26–27) | Migrator: extract → transform → load → validate | – |

### 3.6 AI og databaser (INTRO s. 28)

| Pensum | Implementering | Afvigelse og begrundelse |
| --- | --- | --- |
| Query data → send til AI → gem resultat → brug i forretningen | Elevens gennemførte timer og lærernoter → opsummering → `ai_student_summaries` | – |
| Lokal model i udvikling, ekstern eller slået fra i produktion | `AI_PROVIDER=ollama | openai | fake | disabled` | – |
| Gemmes som en del af domænemodellen | Tabel med FK til eleven, model, tidspunkt og antal kilder | – |

### 3.7 Miljøer og drift (PROJ, INTRO s. 23 og 29, DOCKER)

| Pensum | Implementering | Afvigelse og begrundelse |
| --- | --- | --- |
| Docker Compose til udvikling | Postgres + (profil `nosql`) MongoDB og Neo4j | – |
| Produktion i skyen | Hetzner CPX22 med Docker Compose (ADR-008) | Managed services fravalgt: pris og læring; konsekvens: egen backup og patching |
| Replikering og sharding (INTRO s. 19) | Ikke brugt; skaleringsvej beskrevet | Én node er nok for én køreskole |
