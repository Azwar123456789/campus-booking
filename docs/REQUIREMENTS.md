# REQUIREMENTS – requirements matrix

Kilde: **E** = eksamensbeskrivelsen "Eksamensprojekt – krav og format", **U** = undervisningsmaterialet, **P** = projektets egne krav.
Status opdateres løbende: ☐ ikke startet · ◐ i gang · ☑ færdig og verificeret.

> Tabellen gælder Full-stack-eksamen (18.12) og opdateres i den fase. Databaser 2 har sin egen checkliste nedenfor.

| # | Krav | Kilde | Bevis i projektet | Dag | Status |
| --- | --- | --- | --- | --- | --- |
| R1 | Web i Next.js, mobil i React Native, backend i Nest.js | E | apps/web, apps/mobile, apps/api | 1-7 | ◐ |
| R2 | Frontends med forskellige roller | E | Web: admin + instructor. Mobil: student | 3-6 | ☐ |
| R3 | Login + oprette/redigere data som andre bruger | E | Lærere opretter tider, elever booker, lærere ser bookinger | 3-6 | ☐ |
| R4 | Database modelleret professionelt | E, U | ER i 3NF, migrations, constraints, seed | 2 | ◐ |
| R5 | Authentication | E, U | bcrypt + JWT | 3 | ☐ |
| R6 | RBAC i backend + ejerskabstjek | P, U | JwtAuthGuard, RolesGuard, @Roles() | 3 | ☐ |
| R7 | REST efter HTTP-principper | U | Ressource-URL'er, statuskoder, DTO-validering | 4 | ☐ |
| R8 | Samtidige bookinger håndteres | P | Transaktion + rækkelås + DB-constraint, test | 4 | ☐ |
| R9 | Flere understøttende libraries, begrundet | E | DECISIONS.md | løbende | ◐ |
| R10 | Professionel struktur og kodedesign | E | Modulær monolit, lag, DI, C4 | alle | ◐ |
| R11 | Deployet uden source code | E | Live web, API, elev-app web-build på HTTPS | 2, 8 | ☐ |
| R12 | Mobil-app kan afprøves af censor | E | Web-build + APK + iPhone-demo | 6, 8 | ☐ |
| R13 | CI/CD og containerisering | U, P | Actions → GHCR → Hetzner | 2, 8 | ☐ |
| R14 | Database ikke offentlig | P | Ingen DB-port ude, SSH-tunnel | 8 | ☐ |
| R15 | README: navn + GitHub-brugernavn | E | README "For eksaminator og censor" | 1 | ☑ |
| R16 | README: formål, live-links, demo-brugere | E | README "For brugere" | 1, 9 | ◐ |
| R17 | README: installation, arkitektur, naming, mappestruktur | E | README "For udviklere" | 1, 9 | ◐ |
| R18 | README: alle endpoints + brugere/roller | E | Endpoint-tabel | 4, 9 | ☐ |
| R19 | README: opsætning af AI-agenter | E | AGENTS.md, CLAUDE.md | 1 | ☑ |
| R20 | Struktureret AI-proces med kvalitetssikring | E | AI_COLLABORATION.md, PR'er, CI | alle | ◐ |
| R21 | Praktiske ændringer i kørende kode til eksamen | E | Træning Dag 10 | 10 | ☐ |
| R22 | Navigere og forklare arkitekturen | E | ARCHITECTURE.md, daglige spørgsmål | alle | ☐ |
| R23 | Git-workflow | U | Issues, branches, PR'er, tags | alle | ◐ |
| R24 | Tests og statisk analyse | U | Jest, Supertest, ESLint, typecheck i CI | 4, 7 | ◐ |
| R25 | Kun fiktive data | P | Seed-script | 2 | ☑ |
| R26 | Realtime (Should) | U | WebSocket gateway | 7 | ☐ |

## Databaser 2 (KEA 9941202) – eksamenschecklist

Kilder: **D** = projektbeskrivelsen `Databases2 - Project.docx`, **S** = Introduction-slides 2026, **K** = KEA-kataloget.
Status: ☐ mangler · ◐ implementeret, men ikke verificeret på udviklerens Mac eller i produktion · ☑ implementeret og verificeret.
Pensumhenvisninger står i `CURRICULUM.md`. Verifikation: `bash scripts/verify-db-exam.sh` (resultat i `.verify/summary.txt`).

| # | Krav | Kilde | Bevis i projektet | Status |
| --- | --- | --- | --- | --- |
| DB1 | Begrundet valg af databaseteknologi | D, K | ADR-004, `CURRICULUM.md` | ☑ |
| DB2 | Design og fysisk database | D | `docs/DATABASE.md`, migrations | ☑ |
| DB3 | Seed med realistiske data, ≥ 20 rækker pr. entitet | D | `seed.ts` | ☑ |
| DB4 | ≥ 100 poster pr. entitet, genereret til den relationelle database | S | `seed.ts` | ☑ |
| DB5 | Integration via ORM eller native queries | D, S | TypeORM + parameteriseret SQL | ☑ |
| DB6 | Transaktioner, hvor flere operationer hører sammen | D, S | Booking, aflysning, gennemførelse | ☑ |
| DB7 | Indexes, hvor der filtreres, med dokumenteret effekt | D, S | `docs/PERFORMANCE.md` | ☑ |
| DB8 | Password hashing | D | bcrypt cost 12 | ☑ |
| DB9 | Beskyttelse mod SQL injection | D | Parametre, DTO-validering | ☑ |
| DB10 | Admin-konto | D | Rolle `campus` | ☑ |
| DB11 | App-konto med mindste rettigheder | D | Rolle `campus_app` | ☑ |
| DB12 | Design i 2 andre databaseteknologier | D | `docs/ALTERNATIVES.md` | ☑ |
| DB13 | Samme funktionalitet implementeret i relationel, dokument og graf | S | `/api/*`, `/api/mongo/*`, `/api/neo4j/*` | ☑ |
| DB14 | Sammenligning: fordele, ulemper, integritet, normalisering, sikkerhed, komplekse queries | D | `docs/ALTERNATIVES.md` | ☑ |
| DB15 | Stærke eksempelqueries i hvert design | D | `docs/ALTERNATIVES.md` | ☑ |
| DB16 | Migrationsproces til de to andre databaser | D | `docs/ALTERNATIVES.md` | ☑ |
| DB17 | Migrator-applikation med validering | S | `apps/api/src/migrator` | ☑ |
| DB18 | AI-genererede data gemt i domænemodellen | S | `ai_student_summaries` | ☑ |
| DB19 | Pagination, filtrering, sortering; ingen endpoints med ubegrænsede data | S | `GET /api/lessons`, `GET /api/admin/students` (pagineret og søgbar i databasen); kalenderen er begrænset til 14 dage. Elevens egne lister (bookinger, evalueringer) er afgrænset af én elevs forløb | ☑ |
| DB20 | Integrationstests mod rigtig database, inkl. transaktioner | S | `apps/api/test` | ☑ |
| DB21 | Udviklingsmiljø i Docker Compose | D, S | `infra/docker-compose.yml` | ☑ |
| DB22 | Produktionsmiljø i skyen (web-app + database) | D, S | Hetzner CPX22: portal, API, PostgreSQL 18, MongoDB 7, Neo4j 5 bag Caddy/HTTPS. `verify-production.sh` 8.12 kl. 14.06: 30/30 API-tjek, portal, lukkede porte, `SERVER CHECK COMPLETE`, `PRODUCTION VERIFIED`; migrator 11/11; backup | ☑ |
| DB23 | Backup og testet gendannelse | U (Security) | `scripts/db-backup.sh` | ☑ |
| DB24 | Synopsis 3–5 normalsider: kontekst, valg, refleksion | K | Afleveres 10/12 | ☐ |
| DB25 | Projektet tilgængeligt i Git under eksamen | K | GitHub + tag `synopsis-2026-12-10` | ◐ |
| DB26 | Mundtlig: 10 min oplæg + 15 min eksamination | K | Øves 11/12 | ☐ |

## Afsluttende kontrol (2026-12-08)

Kolonnerne skelner mellem **implementeret** (koden findes), **testet** (automatisk test i `npm run check` eller
`verify-db-exam.sh`), **dokumenteret** og **verificeret** (kørt med grønt resultat: lokalt L = `verify-db-exam.sh` 16/16
den 7.12 kl. 23:59 og igen 8.12 på den mergede version, P = `verify-production.sh` den 8.12 kl. 14.06 på commit 6bbe7c5).

| Emne | Implementeret (hvor) | Testet | Dokumenteret | Verificeret |
| --- | --- | --- | --- | --- |
| ER-diagram, 3NF | 8 tabeller, 1 view (migrations) | `migration:check` | DATABASE.md (ER + normalisering) | L |
| PK, FK, UNIQUE, CHECK, EXCLUDE | migrations, `CHK_*`, `EXCL_lessons_instructor_no_overlap` | database-constraints.e2e, evaluations.e2e | DATABASE.md | L, P |
| Trigger | `TRG_evaluation_areas_fixed_wording` | evaluations.e2e | DATABASE.md, demo 07 | L |
| Transaktioner, låse, faste låserækkefølger | `bookings.service.ts` (`book`), `lessons.service.ts` (`complete`, `cancel`) | bookings.e2e (inkl. samtidighed) | DATABASE.md, ADR-007/016 | L, P |
| Isolationsniveauer, deadlocks | Demonstreret (READ COMMITTED i appen; REPEATABLE READ i migratoren) | demo 02–04 (manuel) | demo 00-README, CURRICULUM | Manuelt i DataGrip |
| Dobbeltbooking | Lås elev → lektion, partial unique index, EXCLUDE for lærere, kapacitet 1 | bookings.e2e, nosql-spec (MongoDB, Neo4j) | DATABASE.md, ALTERNATIVES 2 | L, P |
| Indexes, EXPLAIN ANALYZE | Indexes i migrations; perf-database 333.640 lektioner à 90 min | `perf-analysis.sh` | PERFORMANCE.md | L (PG 18.7, 9.12: 1 + 5 kørsler; tidligere PG 16 og 18) |
| Pagination | `hasMore`, `limit` ≤ 100 på alle lister | lessons.e2e, evaluations.e2e | README, DEVELOPMENT | L |
| Password hashing | bcrypt cost 12 | auth.e2e | SECURITY.md | L, P |
| SQL injection | Parametre overalt, DTO-validering, escaped ILIKE | Indirekte: privileges.e2e (app kan ikke køre DDL/DELETE), evaluations.e2e (`%` i søgning er bogstaveligt) | SECURITY.md | L |
| Least privilege | 4 logins, app uden DELETE/DDL, readonly-migrator | privileges.e2e, demo 06 | DATABASE.md, ADR-028 | L, P |
| MongoDB-dokumentdesign | Indlejrede bookinger, snapshot, `bookedCount`, indexes, custom role | nosql-spec | ALTERNATIVES 1–3 | L, P |
| Neo4j-grafdesign | Labels, `TEACHES`, `BOOKED` med properties, constraints, indexes | nosql-spec | ALTERNATIVES 1–3 | L, P |
| Migration mellem databaser | `src/migrator` (extract/transform/load/validate) | transform.spec, nosql-migrate | ALTERNATIVES 5, ADR-033 | L, P |
| Datavalidering | DTO'er (class-validator), constraints, migratorens 11 kontroller | e2e | DATABASE.md, ALTERNATIVES | L |
| Backup og restore | `db-backup.sh`, `db-restore-test.sh`, backup før hver migration | verify-trin `backup`, `restore-test` | DEPLOYMENT.md | L; P: gendannelsestest på serveren 8.12 OK (to gange), backup i deployet og i serverkontrollen; daglig automatisk backup verificeret 9.12 (`campus_booking-20261209T031501Z.dump`); ugentlig automatisk gendannelsestest ikke verificeret endnu |
| Docker Compose (udvikling) | `infra/docker-compose.yml` | Hele `verify-db-exam.sh` | DATABASE.md, demo 00-README | L |
| Produktion på Hetzner | `docker-compose.prod.yml`, Caddy, deploy-workflow | `verify-production.sh` | DEPLOYMENT.md | P (8.12: 30/30, portal, `SERVER CHECK COMPLETE`, `PRODUCTION VERIFIED`) |
| Testdata ≥ 20 (≥ 100) rækker | Seed: alle tabeller med forretningsdata ≥ 100 rækker | seed i verify | DATABASE.md, PROJECT_STATUS | L; `evaluation_areas` har 5 rækker (referencedata) |

**Læringsmål (KEA-kataloget):** avancerede databasearkitekturer og migrationsstrategier (tre databaser, migrator,
ALTERNATIVES), databaser i cloud-infrastruktur (Hetzner, Compose, Caddy, backup), dataintegritet, transaktioner,
sikkerhed og performance (afsnittene ovenfor), vurdering og begrundelse af arkitekturen (ADR'er, ALTERNATIVES 4),
dokumentation og kvalitetssikring (CI, verify-scripts, denne matrix).

**Kun teori, ikke implementeret** (må ikke fremstilles som implementeret): CAP og BASE (perspektivering i ALTERNATIVES 4),
replikering til flere noder og read replicas, sharding, Redis, point-in-time recovery, row level security, distribuerede
transaktioner. MongoDB kører som replica set med én node (krævet for transaktioner), ikke for høj tilgængelighed.

**Reelle mangler:** ingen tekniske. Tilbage er DB24 (synopsis), DB25 (tag ved aflevering) og DB26 (mundtlig).

