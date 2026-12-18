# REQUIREMENTS – requirements matrix

## Full-stack Applikationsudvikling med AI – kravmatrix

Kilder: **E** = eksamensbeskrivelsen "Eksamensprojekt – krav og format", **U** = undervisningsmaterialet (NestJS og MVC,
NestJS + TypeORM-relationer, React Native-opsætning og navigation, tab-øvelsen, MVC-præsentationen, Express/Bruno-øvelser),
**P** = projektets egne krav. Status: ☐ mangler · ◐ i gang · ☑ færdig og verificeret. Opdateret 2026-12-17.
Aflevering: GitHub-link i Wiseflow 18.12.2026; der må pushes frem til eksamen.

**Afsluttende verifikation 17.12.2026 (efter oprydning, commit `0834471`):** på udviklerens Mac er `npm run check`
(Prettier, ESLint, TypeScript, unit-tests, e2e mod PostgreSQL inkl. sikkerhedstests), `migration:check`, `next build` og
`expo export --platform web` bestået, og GitHub CI er grøn for `0834471`. Den deployede version er stadig Demo V7
(`5776bf7`); ændringerne efter V7 er dokumentation og oprydning uden funktionelle ændringer.

### Projektet (E)

| # | Krav | Bevis i projektet | Status |
| --- | --- | --- | --- |
| F1 | Web i Next.js, mobil i React Native, backend i Nest.js | `apps/web`, `apps/mobile` (Expo SDK 58), `apps/api` | ☑ alle tre bygger; web og API i produktion, mobil afprøvet på iPhone 9.12 |
| F2 | To frontends; må have forskellige features og roller | Web: admin, kørelærer, elev. Mobil: elev og kørelærer (ADR-037, ADR-039) | ☑ begge afprøvet manuelt 16.12 (V7) |
| F3 | Login og oprette/redigere data, som andre brugere anvender | Kørelærere opretter tider, elever booker, kørelærere evaluerer | ☑ web, produktion 8.12 |
| F4 | Frit valg af database; flere er tilladt | PostgreSQL (primær), MongoDB og Neo4j | ☑ |
| F5 | Varierede aspekter af platformene og flere understøttende libraries | API: TypeORM, class-validator, Passport/JWT, bcrypt, @nestjs/config. Web: App Router, Tailwind. Mobil: Expo Router (Stack, Tabs, nested Stack), SecureStore, expo-symbols. Begrundet i `DECISIONS.md` | ☑ |
| F6 | "Professionelt opbygget applikation": struktur og kodedesign | Modulær monolit, controller → service → repository, DTO'er, delt typepakke, ADR'er, diagrammer i `ARCHITECTURE.md` | ☑ |
| F7 | Database, backend, web **og mobil** deployet til brugere uden udviklingsværktøjer | Demomiljø 16.12: `demo.booking.campuskoreskole.dk` (portal), `app.demo.booking.campuskoreskole.dk` (mobilappens web-build og API). Kontrolleret internt og udefra (`.verify/demo-caddy-20261216T185940.log`); endelig version `demo-2026-12-16-v7` (`.verify/demo-deploy-20261216T225300.log`), manuelt testet 16.12 på desktop, iPhone Safari og Expo Go | ☑ |
| F8 | Isoleret demomiljø, så Databaser 2-versionen ikke påvirkes | Eget Compose-projekt, database og volume, egne logins og JWT-hemmelighed; kun produktionens Caddy er genskabt, og produktionen svarede før og efter (ADR-038) | ☑ |
| F9 | Alle gruppemedlemmer fremgår (individuelt: fuldt navn og GitHub) | README "Eksamen" | ☑ |

### README (E)

| # | Krav | Bevis i projektet | Status |
| --- | --- | --- | --- |
| F10 | Censor: fulde navn og GitHub-brugernavn | README | ☑ |
| F11 | Brugere: formål og brug | README "For brugere" | ☑ |
| F12 | Brugere: hvor den er deployet, og hvordan man prøver den (også mobil) | README "Her kører den" | ☑ |
| F13 | Brugere: brugernavne og passwords | README "Demo-brugere": tre e-mails og det særskilte demo-password (kun demomiljøet; begrundelse i `SECURITY.md`, "Demo-login i README") | ☑ 17.12 |
| F14 | Udviklere: lokal installation af front- og backend | README "Lokal installation" (API, web, mobil) | ☑ |
| F15 | Udviklere: arkitektur og teknologivalg | README-tabel, `ARCHITECTURE.md` med diagrammer, `DECISIONS.md` | ☑ |
| F16 | Udviklere: naming conventions og mappestruktur | README "Mappestruktur" og "Navngivning" | ☑ |
| F17 | Udviklere: alle endpoints med method, route og login | README "Endpoints", kontrolleret mod alle controllers 9.12 | ☑ |
| F18 | Udviklere: oversigt over brugere og roller | README "Brugere og roller" | ☑ |
| F19 | AI: opsætning af agenter | `CLAUDE.md`, `AGENTS.md`, `apps/mobile/AGENTS.md` | ☑ |

### AI og eksamen (E)

| # | Krav | Bevis i projektet | Status |
| --- | --- | --- | --- |
| F20 | Struktureret AI-proces med kvalitetssikring | `AI_COLLABORATION.md` (udvikleren / AI), `CLAUDE.md`, branches, PR'er, CI | ☑ |
| F21 | Kunne bruge AI under eksamen til fejlrettelser og nye features | Øvelser i `docs/EXAM_GUIDE_FULLSTACK.md` (afsnit "Øv disse ændringer") | ☐ øvelserne er beskrevet, ikke gennemført |
| F22 | Navigere i og forklare arkitekturen | `ARCHITECTURE.md`, `docs/EXAM_GUIDE_FULLSTACK.md` (projektkort, login-, booking-, Docker- og CI-flow) | ◐ guiden er skrevet 17.12; forståelsen øves frem til 5.1 |
| F23 | Repo tilgængeligt for eksaminator og censor; link i Wiseflow 18.12 | Underviseren krævede 18.12, at repoet er **offentligt**. Sikkerhedskontrol af hele historikken (`SECURITY.md`, 18.12) før offentliggørelse | ◐ offentligt og link i Wiseflow: udvikleren 18.12 |
| F24 | 5 min præsentation + 20 min eksamination med praktiske ændringer i kørende kode | Forslag til præsentation i `docs/EXAM_GUIDE_FULLSTACK.md` | ☐ øves |

**Uafklarede eller afhængige krav (17.12):**

- F23: repoet gøres offentligt (underviserens krav 18.12), og udvikleren afleverer linket i Wiseflow senest 18.12.
- F21 og F24 er mundtlige og kan kun forberedes, ikke opfyldes i repoet.
- U6 og U7: Ollama, Continue og Bruno er installeret eller forberedt, men der er ingen dokumenteret kørsel.
- Den officielle eksamensbeskrivelse ligger ikke i repoet; matrixen gengiver kravene, som udvikleren har beskrevet dem.

### Undervisningen (U)

| # | Emne | Hvor i projektet | Status |
| --- | --- | --- | --- |
| U1 | NestJS og MVC: module, controller, service, repository, DTO + `ValidationPipe`, `ConfigModule` | `apps/api/src/*`, `app.setup.ts`, `config/env.validation.ts` | ☑ |
| U2 | TypeORM-relationer og REST-struktur for relationer | `users`↔`student_profiles` (1:1), `lessons`/`bookings` (N:1), `POST /lessons/:id/bookings` | ☑ |
| U3 | MVC-lag fra 1. semester: router, controller, repository | NestJS-decorators (router), controller, service, repository | ☑ |
| U4 | React Native: View, Text, TextInput, FlatList, SectionList, ScrollView, Pressable, state, props, Flexbox | `apps/mobile/src` | ☑ afprøvet på iPhone 9.12 |
| U5 | Navigation: Stack, Tabs, nested Stack, route parameters, `useFocusEffect` | `apps/mobile/src/app`, `src/lib/use-api.ts` | ☑ afprøvet på iPhone 9.12 |
| U6 | Lokal AI: Ollama og Continue | AI-funktionen kan bruge Ollama (ADR-030); admin kan se og bestille opsummeringer i elevlisten (web, 16.12). Testet automatisk med testudbyderen (`ai.e2e-spec.ts`) | ◐ Ollama-udbyderen er implementeret, men ikke verificeret med en rigtig lokal model; Continue ikke dokumenteret |
| U7 | Afprøvning af endpoints med Bruno | `bruno/` (10 requests med assertions) | ◐ samlingen findes; ikke kørt i Bruno endnu |
| U8 | Deployment i skyen | Hetzner, `DEPLOYMENT.md` | ☑ API og web |
| U9 | Diagrammer: sekvens og tilstandsmaskine | `ARCHITECTURE.md`: bookingsekvens, bookingtilstande, appens navigation (Mermaid) | ☑ |

### Projektets egne krav (P)

| # | Krav | Bevis i projektet | Status |
| --- | --- | --- | --- |
| P1 | Samtidige bookinger håndteres | Transaktion, rækkelås, constraints (Databaser 2) | ☑ |
| P2 | Database ikke offentlig | Ingen DB-port ude; SSH-tunnel | ☑ |
| P3 | CI/CD og containere | GitHub Actions → GHCR → Hetzner | ☑ |
| P4 | Kun syntetiske data | Seed | ☑ |
| P5 | Mobil P0: login/logout, ledige tider, filter (kørelærer, gear), detaljer og booking, mine bookinger, afbestilling, fremskridt, loading/error/empty, udløbet login | `apps/mobile` | ☑ booking og afbestilling afprøvet på iPhone 9.12; profilfanen mangler afprøvning |
| P6 | Mobil P1: teorihold, vurderinger, design | – | ☐ hvis tid |
| P7 | Mobil UI-rettelser (etape 3), fundet på iPhone 9.12 | `apps/mobile` | ☑ rettet 9.12 (fælles header og scroll-insets, ikoner) og afprøvet på iPhone. Log ud ligger nu på Profil (ikke afprøvet på iPhone). Tandhjulet er Expo Gos udviklerknap, ikke appens |
| P8 | Kørelærerværktøjer (16.12): overblik, kalender, opret køretid med elevsøgning, booking direkte til elev (også af en eksisterende ledig tid), redigering og aflysning, fremmøde, noter og smiley-evaluering, Mine elever, Find elev, elevprofil; medarbejderlogin i mobilappen; tydelige succesdialoger | API, `apps/web/src/app/korelaerer`, `apps/mobile/src/app/(tabs)/{overblik,kalender,opret,elever}`, ADR-039 | ◐ implementeret og udrullet i demoen 16.12 (`demo-2026-12-16-v3`); `npm run check` grøn (e2e 103/103), CI og Demo images grønne; manuel test af de nye funktioner udestår |
| P9 | Ensartet elev- og kørelærer-oplevelse på mobil og web (16.12 aften): Mine bookinger med kørsel og teori i Kommende/Tidligere/Afbestilte og filter Alle/Kørsel/Teori; Book teori som egen side; kørelærerens mobilfaner Overblik, Kalender, Opret, Elever, Profil; ekstra lektioner vist som "19 af 19 + 1 ekstra"; ugentlig gentagelse fjernet | `packages/shared/src/bookings.ts`, `apps/web/src/components/my-bookings.tsx`, `apps/mobile/src/app/(tabs)` | ☑ udrullet i demoen 16.12 som endelig eksamensversion (`demo-2026-12-16-v7`) med alle kontroller OK; lokalt grønt: `npm run check` (inkl. e2e), `next build`, `expo export`; CI #41 grøn; manuelt testet 16.12 af udvikleren på desktop, iPhone Safari og Expo Go (login og bundmenu godkendt) |

**Fravalgt:** realtime med WebSocket (kræves ikke; mere kompleksitet end værdi), offentlig signup og e-mailbekræftelse
(køreskolen opretter eleverne), TanStack Query og Redux (intet konkret behov, ADR-037).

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
| DB24 | Synopsis 3–5 normalsider: kontekst, valg, refleksion | K | Afleveres 10/12 | ☑ afleveret 10.12 |
| DB25 | Projektet tilgængeligt i Git under eksamen | K | GitHub + tag `synopsis-2026-12-10` | ☑ tag `synopsis-2026-12-10` på `4f43424` |
| DB26 | Mundtlig: 10 min oplæg + 15 min eksamination | K | Øves 11/12 | ☑ bestået 12.12 (karakter 10) |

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

