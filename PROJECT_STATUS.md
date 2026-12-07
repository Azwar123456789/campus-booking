# PROJECT_STATUS

_Sidst opdateret: 2026-12-07 aften (Databaser 2: alle krav implementeret på stablede branches; verifikation på Mac afventer)_

## Databaser 2 – status 2026-12-07

Plan og prioritering: `docs/PLAN.md` (afsnit *Databaser 2*). Checkliste: `docs/REQUIREMENTS.md`. Pensum: `docs/CURRICULUM.md`.

| Branch (stablet i denne rækkefølge oven på `feat/auth`) | Indhold | Verificeret |
| --- | --- | --- |
| `feat/db-exam-plan` | Plan, checkliste, CURRICULUM.md | – |
| `feat/db-roles` | Fire databaselogins, `db:roles`, privilege-tests (ADR-028) | SQL mod PostgreSQL 16 i Claudes miljø; TS: typecheck + lint |
| `feat/lessons` | Lektionsliste, opret, gennemfør/aflys (transaktion over 2 tabeller), noter, fremskridts-view (ADR-029) | Migration og view mod PG 16; typecheck + lint |
| `feat/seed-volume` | 164 brugere, ca. 2.400 lektioner, ca. 2.100 bookinger (ADR-031) | Indlæst i PG 16: alle constraints og regler holder |
| `feat/index-analysis` | `PERFORMANCE.md`, perf-scripts, `hasMore` i stedet for total | Målt på PG 16 med 334.080 lektioner |
| `feat/ai-summaries` | AI-opsummeringer gemt i databasen (ADR-030) | typecheck + lint |
| `feat/nosql` | MongoDB + Neo4j-endpoints, migrator, `ALTERNATIVES.md` (ADR-032, ADR-033) | Verificeret 7/12 (se nedenfor) |
| `feat/deploy` | Dockerfile, prod-compose, Caddy, deploy-workflow, backup + restore-test (ADR-034) | – (kræver server) |
| `feat/demo-sql` | DataGrip-scripts til eksamen | – |
| `docs/db-exam-status` | Denne status, README-endpoints, synopsis-disposition | – |
| `feat/prod-server` | Server-scripts, deploy-setup, syntetiske AI-rækker, datavagter, rettelser fra verifikationen | Verificeret 7/12 |

**Verificeret 2026-12-07 18:06 på udviklerens Mac (`bash scripts/verify-db-exam.sh`, alle 15 trin OK):**
PostgreSQL 18 + MongoDB 7 + Neo4j 5 i Docker. Roller, migrationer, seed (164 brugere, 150 profiler, 2.374 lektioner,
2.118 bookinger, 189 syntetiske AI-opsummeringer), `npm run check` (format, lint, typecheck i alle workspaces, 6 unit-tests,
66 e2e-tests), migrator (alle 11 valideringer OK mod Postgres), NoSQL-tests (9: samme bookingregler og samtidighed i MongoDB
og Neo4j), performance-analyse på PG 18, `pg_dump` + gendannelsestest, Docker-image til `linux/amd64` og `npm audit` (ingen
high/critical i produktion). Undervejs fundet og rettet ved roden: typefejl i migratoren, stale-data-rækkefølge i
migratoren (E11000), pool større end rollens forbindelsesgrænse, og en stikprøvekontrol, der talte dokumenter i stedet for
bookinger. Ingen tests eller constraints svækket.

**Produktion verificeret 2026-12-07 (udvikleren; PR #18, commit f7f7cbe, Actions-run 47891956191):** Hetzner CPX22,
Helsinki. `scripts/verify-production.sh`: 29/29 API-tjek – DNS A/AAAA, HTTP→HTTPS (308), Let's Encrypt-certifikat
(gyldigt til 7. marts 2027), HSTS/nosniff/DENY, IPv6, port 3000/5432/27017/7474/7687 lukkede, 401/403, AI slået fra (503),
login, samme lektioner og fremskridt fra Postgres, MongoDB og Neo4j, booking + dobbeltbooking (409) + aflysning i alle tre.
Første datakørsel (`03-first-data.sh`): migration Postgres → MongoDB/Neo4j på 8 s, 11/11 valideringer OK. Data: 164
brugere, 150 elevprofiler, 2.374 lektioner, 2.131 bookinger, 185 syntetiske AI-opsummeringer. Ressourcer: RAM 1.237 af
3.814 MiB, disk 12 %, swap 0. PostgreSQL 18.7.

**Fejl fundet i loggen (`.verify/prod-server.log`):** serverdelen af verifikationen stoppede efter Postgres-versionen, men
meldte alligevel OK. Årsag: `docker compose exec` arver scriptets stdin, og med `ssh … bash -s < script` læste den første
`exec` resten af scriptet. Migratorvalidering, backup og ressourcemåling i den kørsel blev derfor ikke udført af
verifikationen (migratoren var verificeret af `03-first-data.sh`, ressourcerne målt separat af udvikleren). Samme fejl
betød, at `docker logout` i deploy-trinnet aldrig kørte. Rettet på branch `fix/server-check-stdin`: alle serverscripts
læser stdin fra `/dev/null`, verifikationen kører serverens kopi af scriptet og kræver slutlinjen `SERVER CHECK COMPLETE`.
**Skal køres igen** efter næste deploy.

**Lokal verifikation af `feat/p0-portal` (2026-12-07, 12/16 trin):** fire trin fejlede af to årsager, begge rettet ved roden:
1. `check` og `test-nosql`: migrationen oprettede en funktion med `CREATE FUNCTION`. Testenes `dropDatabase()` fjerner
   tabeller, views og typer, men ikke funktioner, så anden kørsel fejlede. Nu `CREATE OR REPLACE FUNCTION`.
2. `nosql-migrate` og `nosql-restore`: Neo4j havde 21 BOOKED-relationer for mange. Seed genbruger id'er, og MERGE på hele
   mønstret lavede en ny relation ved siden af den gamle, når samme booking-id nu forbandt en anden elev eller lektion.
   Oprydningen sletter nu relationer, hvis id **eller** endepunkter ikke længere findes i Postgres (BOOKED, TEACHES, ABOUT,
   REQUESTED_BY), og rolle-labels nulstilles. Migratorens validering fangede fejlen, som den skal.
MongoDB "unhealthy" (ENOENT for init-scriptet): en bind mount af én fil binder filens inode; `git checkout` erstatter filen,
så den kørende container ser en slettet fil. Udviklingscompose monterer nu mappen `infra/mongo` i stedet. Produktion er
uændret (scp skriver i den samme fil).

**UX-forbedring på `feat/p0-portal` (2026-12-07 aften):** fælles portalramme, ugekalender, bekræftelser, opdelte sider
(docs/PRODUCT_REQUIREMENTS.md, afsnit 5b). Årsagen til 45-minutters tider var seed-data; seed har nu 90-minutters tider kl.
08–15.30, og progressionen tæller lektioner à 45 min i alle tre databaser (ADR-036). Seed med dags dato: 164 brugere,
ca. 1.870 lektioner, ca. 1.800 bookinger, ca. 185 AI-opsummeringer og ca. 810 evalueringer (alle tabeller med
forretningsdata ≥ 100 rækker).

**Verificeret 2026-12-07 23:59 på udviklerens Mac:** `verify-db-exam.sh` 16/16 OK på `feat/p0-portal` (PostgreSQL 18,
MongoDB 7, Neo4j 5; alle e2e-, unit- og NoSQL-tests, migratorens 11 valideringer, performance, backup og gendannelse,
image, audit) og `next build` af portalen uden fejl. Portalen er afprøvet manuelt som elev, kørelærer og admin.

**Afslutning 2026-12-08:** ny funktionalitet er stoppet. Gennemgangen mod kravmatrixen fandt én reel mangel:
`GET /api/admin/students` returnerede alle elever (DB19). Rettet med pagination og søgning i databasen og en e2e-test.
`verify-production.sh` tjekker nu også portalen (DNS, HTTPS, certifikat, `/api` på samme origin).

Eksamensversionen er tagget `exam-verified-2026-12-07` (f7f7cbe), før produktfasen (`docs/PRODUCT_REQUIREMENTS.md`) begyndte.

**Næste skridt for udvikleren:** `npm install mongodb@^6 neo4j-driver@^5 -w @campus-booking/api` og `bash scripts/verify-db-exam.sh`.
Bestil Hetzner-serveren og giv domæne + e-mail (se `docs/DEPLOYMENT.md`). Skriv synopsen ud fra `docs/SYNOPSIS_OUTLINE.md`.

## Eksamensdatoer (2026-12-02)

- **12. dec:** Databaser 2 (KEA 9941202): synopsis 3-5 normalsider + mundtlig eksamen (10 min oplæg, 15 min eksamination). Projektet i Git.
- **18. dec:** Aflevering, webudvikling med AI (dette projekts oprindelige eksamensbeskrivelse).
- **Prioritet til 12. dec:** de dele, der tæller til begge: bookingtransaktion, auth/RBAC, backup og migrationer. Web, mobil og deploy 13.-17. dec.
- **Afklaret 7/12:** synopsen afleveres 10/12; solo er godkendt.

## Overblik

| Dag | Fokus | Status |
| --- | --- | --- |
| 0 | Analyse, beslutninger, projektmappe, bootstrap | Færdig |
| 1 | Krav, arkitektur, repo-skelet, GitHub issues/milestones | Færdig |
| 2 | Database + første deploy (health endpoint live på HTTPS) | Del (a) afventer review; del (b) ikke startet |
| 3 | Auth + RBAC | Ikke startet |
| 4 | Bookingmotor, transaktioner, Swagger, tests | Ikke startet |
| 5 | Web (Next.js) | Ikke startet |
| 6 | Mobil (Expo) | Ikke startet |
| 7 | Integration, fejlhåndtering, e2e | Ikke startet |
| 8 | Fuld CI/CD, backup, rollback, DataGrip via SSH-tunnel | Ikke startet |
| 9 | Code review, sikkerhed, dokumentation, v1.0.0 | Ikke startet |
| 10 | Eksamenstræning | Ikke startet |

## Færdigt

- Analyse og projektplan (Claude-dokument "campus-booking – Analyse og projektplan (Dag 0)"), nu samlet i `docs/PLAN.md`.
- Eksamensbeskrivelsen læst; requirements matrix i `docs/REQUIREMENTS.md`.
- Beslutninger ADR-001-011 i `docs/DECISIONS.md` (domæne, TestFlight og fælles kontekst besluttet 2026-11-25).
- Projektmappe oprettet med CLAUDE.md, AGENTS.md, README-skabelon, docs og `scripts/check-env.sh`.
- Claude Code 2.1.332 installeret på udviklerens Mac (`~/.local/bin`) og startet i projektmappen.
- Bootstrap (`docs/BOOTSTRAP.md` trin 1-4):
  - Miljøtjek i `docs/ENVIRONMENT.md`. Node 24 og npm 11 genbruges (`.nvmrc` = `24`).
  - `gh` 2.105.0 installeret med udviklerens ok.
  - Git-repo på `main` og privat GitHub-repo https://github.com/Azwar123456789/campus-booking (HTTPS).
  - Navn og GitHub-brugernavn udfyldt i README og AGENTS.

- **Dag 1** (issue #1 og #2, PR #12 og #13 merget af udvikleren):
  - Milestones Dag 1-10 og issues #1-#11 på GitHub.
  - ADR-012-020 og `docs/ARCHITECTURE.md` (C4 niveau 1-3 og bookingflow).
  - Monorepo: `apps/api` (NestJS 11), `apps/web` (Next.js 16.4, Tailwind 4), `apps/mobile` (Expo SDK 58)
    og `packages/shared`.
  - Prettier, ESLint, typecheck og CI (format, lint, typecheck, test, e2e, `next build`).
  - `docs/SECURITY.md` med audit-vurdering.

## I gang – Dag 2 (a), branch `feat/database-local` (del af issue #3)

- **Database:** PostgreSQL 18 i Docker Compose (`infra/docker-compose.yml`) via OrbStack. Volumen ligger på
  `/var/lib/postgresql` (verificeret mod imaget: `PGDATA=/var/lib/postgresql/18/docker`). Porten er kun bundet
  til `127.0.0.1`, og testdatabasen `campus_booking_test` oprettes automatisk.
- **API:**
  - TypeORM-entities: `users`, `student_profiles`, `lessons`, `bookings`.
  - En håndskrevet første migration med alle constraints.
  - `@nestjs/config` med validering af miljøvariabler.
  - `GET /api/health` (200, eller 503 hvis databasen er nede) og global `ValidationPipe`.
  - `strict` TypeScript i api.
- **Seed:** Fiktive data (1 admin, 2 lærere, 4 elever, 47 lektioner, 10 bookinger). Kører i én transaktion og
  springer over, hvis der allerede findes brugere.
- **CI:** Postgres 18-service, e2e-tests og `migration:check` (entities skal svare til migrations).
- **Docs:** `docs/DATABASE.md` med ER-diagram, constraints, DataGrip-guide og demo-brugere.

## I gang – bookingtransaktion, branch `feat/booking-transaction` (issue for Dag 4 rykket frem)

- `BookingsService.book()` og `cancel()` i én transaktion med lås på elev → lektion (ADR-016) og reglerne fra ADR-018.
- Fejl som `BookingError` med kode (ingen HTTP i servicen). Controller og HTTP-mapping kommer sammen med auth.
- `test/bookings.e2e-spec.ts`: 11 regeltests + 4 samtidighedstests.
- Beskrevet i `docs/DATABASE.md` under "Bookingtransaktionen".
- **Verificeret på Mac 2026-12-02:** `npm run check` grøn, 25/25 tests. PR #16 oprettet.

## I gang – auth og bookingendpoints, branch `feat/auth` (stacked på #16)

- Pakker: `@nestjs/jwt` 11, `@nestjs/passport` 11 (v12 er ESM-only, se ADR-027), `passport`, `passport-jwt` (+ types). Installeret af udvikleren.
- `POST /api/auth/login`, `GET /api/auth/me`, globale guards med `@Public()` og `@Roles()` (ADR-027).
- Bookingendpoints for elever og `BookingErrorFilter` (404/403/409 med fejlkode).
- `JWT_SECRET` i env-validering, `.env.example` og CI. En tilfældig værdi er tilføjet i udviklerens lokale `.env`.
- `test/auth.e2e-spec.ts`: 13 tests (login, 401/403, manipuleret token, endpoints).
- **Verificeret på Mac 2026-12-02:** `npm run check` grøn efter skift til v11 af auth-pakkerne.
- `npm install` viste 1 critical sårbarhed (før: 21 moderate). Skal undersøges med `npm audit --omit=dev`.

## Mangler / åbne punkter

Tilbage efter ADR-012-026:

- **Før PR (b) på Dag 2:** domænenavn (ADR-009), e-mail til Let's Encrypt (ADR-025) og godkendelse af CX23-prisen (ADR-026).
- **Dag 8:** hvor backup opbevares uden for serveren, og hvordan den krypteres (ADR-026).
- **Dag 2:** ARM64 lokalt mod AMD64 på Hetzner. Images bygges i Actions til `linux/amd64` (se `docs/PLAN.md`, Deployment).
- **Dag 2:** OrbStack startes, og `DOCKER_CONTEXT=orbstack` sættes i projektets scripts. Den globale context ændres ikke.
- `npm audit`: 21 moderate fund, ingen i produktion for api/web/shared (se `docs/SECURITY.md`). Gennemgås igen Dag 9.
- Lille fejl i `scripts/check-env.sh`: den viser en tom linje for nvm i stedet for "NOT INSTALLED".
- Eksamensdato og afleveringsfrist (udvikleren tilføjer).
- Bookingregler fra den rigtige køreskole. Indtil da bruges foreløbige standardværdier (ADR-018).

## Kendte fejl

Ingen endnu.

## Testresultater

2026-11-26, lokalt på `feat/database-local`:
- `npm run check` er grøn. Unit: 2 tests (HealthController). E2e: 10 tests (9 database-constraints og 1 health mod testdatabasen).
- Migration up, down og up igen virker. `migration:check` viser ingen forskel mellem entities og migration.
- Seed virker, og en ny kørsel springer korrekt over.
- Det byggede API (`node dist/main.js`): `/api/health` gav 200, derefter 503 med databasen stoppet og 200 igen efter genstart.
- Migrations findes også fra `dist/`, hvilket skal bruges ved deploy.
- CI kører, når PR'en er oprettet.

2026-11-25, `main` @ `0a3d8b8`: CI og lokalt `npm ci`, `npm run check` og `next build` er grønne.

## Deploymentstatus

Kode: privat repo https://github.com/Azwar123456789/campus-booking (`main`). **Kører på Hetzner siden 2026-12-07**, se *Produktion verificeret* ovenfor. Historik: Accepteret som udgangspunkt: Hetzner CX23 (2 vCPU, 4 GB, Ubuntu 24.04). Bestilles af udvikleren Dag 2
efter fælles gennemgang. DNS: tre nye A/AAAA-records hos Simply.com; eksisterende hjemmeside og e-mail røres ikke.

## Hvad udvikleren har lært

- Eksamen bedømmer forståelse, struktur og kodedesign – ikke produktet.
- En shell læser PATH-ændringer i `~/.zshrc` først ved næste start. Derfor fandt agentens shell ikke `claude`.
- `.nvmrc` og en projektspecifik Docker-context holder projektet adskilt fra andre projekter på samme Mac.
- Dag 1:
  - npm workspaces giver én lockfile og ét `node_modules` med links mellem pakkerne.
  - Stacked PR'er skal merges med merge commit i rækkefølge.
  - Generatorkode skal også gennemgå lint og typecheck.
  - `npm audit --omit=dev` skelner mellem produktions- og udviklingsrisiko.

## Skal kunne forklares til eksamen (Dag 2a)

- Migrations frem for `synchronize`, og hvordan `migration:check` holder entities og skema ens. Migrations er kontrollerede, men
  beskytter ikke selv mod datatab. Det gør review, tests, backup før migration og ændringer i små trin.
- Hver constraint i `docs/DATABASE.md`: hvad den forhindrer, og hvilken fejlkode Postgres giver.
- Hvorfor `EXCLUDE` kræver `btree_gist`, og hvad `[)` betyder.
- Partial unique index: hvorfor kun aktive bookinger skal være unikke.
- 3NF: hvorfor fremskridt beregnes og ikke gemmes, og hvorfor `student_profiles` er en separat tabel.
- Docker-volumen og hvorfor mount-stien ændrede sig i PostgreSQL 18.

## Skal kunne forklares til eksamen (Dag 1)

- C4 niveau 1-3, og hvorfor arkitekturen er en modulær monolit frem for microservices (ADR-003).
- Hvad npm workspaces gør, og hvorfor `shared` bygges til CommonJS (ADR-002, ADR-020).
- Hvad CI kører, og hvorfor `main` kun ændres via PR.
- ADR-016 (låserækkefølge) og ADR-017 (cookie, CSRF, `sessionStorage`) på idéniveau.

## Hvad udvikleren endnu ikke forstår / skal øve

- (udfyldes løbende)

## Skal kunne forklares til eksamen (auth)

- Forskellen på 401 og 403, og hvorfor guards er globale med `@Public()` som undtagelse.
- Hvad der står i en JWT, hvorfor den ikke er krypteret, og hvorfor signaturen gør den umulig at ændre.
- bcrypt: salt, cost og hvorfor login bruger et dummy-hash ved ukendt e-mail.
- Stateless JWT mod opslag pr. request: hvad sker der, når en bruger deaktiveres?

## Skal kunne forklares til eksamen (bookingtransaktion)

- Låserækkefølgen elev → lektion, og hvorfor den forhindrer både overbooking og deadlocks.
- Hvorfor `READ COMMITTED` er nok, når der låses med `FOR UPDATE`, og hvornår `SERIALIZABLE` ville være bedre.
- Forskellen på at håndhæve en regel i servicen (elevens overlap) og i databasen (lærerens overlap med `EXCLUDE`).
- Hvad testene med `Promise.allSettled` beviser, og hvorfor de skal køre mod en rigtig Postgres og ikke mocks.

## Næste konkrete opgave

Kør `npm run check` på `feat/auth`, undersøg den kritiske sårbarhed, review og merge #16 og derefter auth-PR'en.
Derefter: lærerens endpoints (opret lektioner, se bookinger), backup/migration-eksempel og `EXPLAIN ANALYZE` til synopsen.
