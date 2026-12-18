# Campus Booking

Booking- og undervisningssystem til en køreskole (Campus Køreskole, Køge). Elever booker køretimer og teorihold og
følger deres fremskridt; kørelærere åbner tider, registrerer fremmøde og evaluerer; administrationen har overblik.
Ét REST API i NestJS med PostgreSQL, en webportal i Next.js til alle roller og en mobilapp i React Native (Expo) til
elever og kørelærere.

Alle data i projektet er syntetiske. Der findes ingen rigtige elever i databasen.

**Indhold:** [For eksaminator og censor](#for-eksaminator-og-censor) · [For brugere](#for-brugere) ·
[For udviklere](#for-udviklere) · [For AI](#for-ai)

## For eksaminator og censor

| | |
| --- | --- |
| Studerende | **Azwar Zarar**, GitHub [Azwar123456789](https://github.com/Azwar123456789). Individuelt projekt |
| Full-stack Applikationsudvikling med AI | Aflevering 18.12.2026. Kode på branchen `feat/fullstack-ai` (web, mobil, API) i dette offentlige repository |
| Deployet version | Demo `demo-2026-12-16-v7` (kode `5776bf7`, 16.12.2026): kontrolleret på serveren (`.verify/demo-deploy-20261216T225300.log`) og manuelt på desktop, iPhone Safari og Expo Go |
| Seneste kode på GitHub | `feat/fullstack-ai` efter oprydningen 17.12 (fra `0834471`): kun dokumentation, oprydning af skabelonrester og ubrugte eksporter; ingen funktionelle ændringer. Verificeret lokalt (`npm run check`, `next build`, `expo export`) og af GitHub CI. Ikke udrullet, fordi appen er uændret |
| Databaser 2 (KEA 9941202) | Synopsis 10.12.2026. Den færdige version er `main` med tagget `synopsis-2026-12-10` |
| Kravmatrix | [`docs/REQUIREMENTS.md`](docs/REQUIREMENTS.md): hvert krav fra eksamensbeskrivelsen med bevis og status |
| AI-medvirken | Processen og fordelingen mellem udvikleren og AI: [`docs/AI_COLLABORATION.md`](docs/AI_COLLABORATION.md) |
| Eksamensguides | Full-stack: [`docs/EXAM_GUIDE_FULLSTACK.md`](docs/EXAM_GUIDE_FULLSTACK.md) (projektkort, login-, booking-, Docker- og CI-flow). Development Environments: [`docs/EXAM_GUIDE_DEVENV.md`](docs/EXAM_GUIDE_DEVENV.md) og [`docs/devenv/`](docs/devenv/README.md) |

**Hurtigt overblik (Full-stack):**

| Emne | Hvor |
| --- | --- |
| Arkitektur, sekvens- og tilstandsdiagrammer, appens navigation | [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) |
| Beslutninger med alternativer (ADR-001 – ADR-039) | [`docs/DECISIONS.md`](docs/DECISIONS.md) |
| Mobilappen | `apps/mobile/src/app` (skærme), `src/lib` (API-klient, session, token), ADR-037 |
| Afprøvning af API'et | [`bruno/`](bruno/README.md) |
| Plan for udrulning af mobilappen | [`docs/MOBILE_DEPLOYMENT.md`](docs/MOBILE_DEPLOYMENT.md) |

<details>
<summary>Databaser 2: hvor finder jeg hvad</summary>

| Emne | Dokument |
| --- | --- |
| Datamodel, constraints, transaktioner, roller | [`docs/DATABASE.md`](docs/DATABASE.md), migrations i `apps/api/src/database/migrations` |
| Beslutninger og alternativer | [`docs/DECISIONS.md`](docs/DECISIONS.md) (ADR-001 – ADR-036) |
| Indexes og `EXPLAIN ANALYZE` | [`docs/PERFORMANCE.md`](docs/PERFORMANCE.md), `docs/sql/perf/` |
| MongoDB og Neo4j, sammenligning og migrator | [`docs/ALTERNATIVES.md`](docs/ALTERNATIVES.md), `apps/api/src/nosql`, `apps/api/src/migrator` |
| Sikkerhed (least privilege, hashing, injection) | [`docs/SECURITY.md`](docs/SECURITY.md), `apps/api/src/database/role-statements.ts` |
| Kobling til pensum | [`docs/CURRICULUM.md`](docs/CURRICULUM.md) |
| Produktion, backup og gendannelse | [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) |
| DataGrip-demoer til eksamen | `docs/sql/demo/` |
| Status og verifikationsresultater | [`PROJECT_STATUS.md`](PROJECT_STATUS.md) |
| Eksamensguide: hvert emne med kode, demo og spørgsmål | [`docs/EXAM_GUIDE.md`](docs/EXAM_GUIDE.md) |

</details>

## For brugere

### Hvad kan appen

| Rolle | Hvor | Hvad |
| --- | --- | --- |
| Elev | Mobilappen og webportalen (samme funktioner) | Logge ind, finde ledige køretimer (filtrer på kørelærer og gear), booke køretid og tilmelde sig teori, se alle bookinger samlet i Mine bookinger (Kommende, Tidligere, Afbestilte; filter Alle/Kørsel/Teori), afbestille (gratis indtil 24 timer før), følge sit fremskridt |
| Kørelærer | Webportalen og mobilappen (medarbejderlogin; faner Overblik, Kalender, Opret, Elever, Profil) | Overblik over dagens lektioner og næste elev, ugekalender, oprette ledige tider, booke en ny eller eksisterende ledig tid direkte til en elev, redigere og aflyse tider, finde elever (navn, e-mail, telefon) og se elevprofiler, registrere fremmøde, skrive noter og give smileyevalueringer |
| Administrator | Webportalen | Overblik, alle kalendere, elevliste med AI-opsummering af elevens forløb, teorihold og vurderingsområder |

Regler, som systemet håndhæver: en tid kan kun bookes af én elev; eleven kan ikke have to aftaler på samme tid og højst
tre kommende køretimer; elever booker starttider 08.00–17.00; en køretime er 90 minutter og tæller som to lektioner.

### Her kører den

| Del | Adresse | Status |
| --- | --- | --- |
| Webportal (Databaser 2-versionen, produktion) | https://booking.campuskoreskole.dk | Live |
| API (produktion) | https://api.booking.campuskoreskole.dk/api/health | Live |
| **Full-stack-demo: webportal** (alle roller) | https://demo.booking.campuskoreskole.dk | Live siden 16.12.2026 |
| **Full-stack-demo: mobilappen i browseren** (elev og kørelærer; Expo web-build, afprøvet i Safari på iPhone og på computer) | https://app.demo.booking.campuskoreskole.dk | Live siden 16.12.2026 |
| Full-stack-demo: API | https://app.demo.booking.campuskoreskole.dk/api/health | Live siden 16.12.2026 |
| Mobilapp til Android (APK) | – | Ikke bygget. Profilen findes (`apps/mobile/eas.json`), men der er ikke kørt et EAS-build ([`MOBILE_DEPLOYMENT.md`](docs/MOBILE_DEPLOYMENT.md), "Android-APK") |

Demoen er et isoleret miljø på samme server med egen database, egne logins og egen JWT-hemmelighed og kun syntetiske
data ([`docs/MOBILE_DEPLOYMENT.md`](docs/MOBILE_DEPLOYMENT.md)). Mobilappen er deployet som Expo web-build (statiske filer bag Caddy) og kan desuden køres natively i Expo Go på en
telefon (se Lokal installation); den er afprøvet i Expo Go på iPhone 16.12.

AI-funktionen (elevopsummeringer) er slået fra i produktionen og i demoen (ingen sprogmodel på serveren). Ollama-udbyderen er
implementeret (`AI_PROVIDER=ollama`, ADR-030) og testet automatisk med en testudbyder (`ai.e2e-spec.ts`), men er **endnu ikke
verificeret med en rigtig lokal model** (se [For AI](#for-ai)).

### Demo-brugere

Gælder **kun** Full-stack-demoen (`demo.booking.campuskoreskole.dk` og `app.demo.booking.campuskoreskole.dk`). De tre
konti har samme password: **`Demo-c762b70b`**. Det er et særskilt demo-password, genereret til demomiljøet, som har egen
database, egne databaselogins og egen JWT-hemmelighed (ADR-038). Det virker ikke i produktionen, og ingen
produktionshemmeligheder står i repoet. Kontiene giver kun adgang til syntetiske data. Passwordet roteres eller demoen
lukkes efter eksamen ([`docs/SECURITY.md`](docs/SECURITY.md#demo-login-i-readme-f13)).

| Rolle | E-mail | Login |
| --- | --- | --- |
| Elev | `emma.hansen@example.com` | Mobilappen (Elev), eller portalens elevlogin |
| Kørelærer | `anna.kjaer@example.com` | Portalens personalelogin, eller mobilappen (Medarbejder) |
| Administrator | `admin@example.com` | Portalens personalelogin |

Alle 150 syntetiske elever og 12 kørelærere i demoen har samme password; de tre ovenfor er dem, demoen er gennemgået med.

## For udviklere

### Arkitektur og teknologi

Modulær monolit: ét API og to tynde klienter, der deler typer gennem `@campus-booking/shared`. Al forretningslogik
(bookingregler, transaktioner, adgang) ligger i API'et. Detaljer og diagrammer: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

| Del | Teknologi | Hvorfor (ADR) |
| --- | --- | --- |
| API | NestJS 11, modulær lagdelt arkitektur: controller → service → repository (MVC-mønsteret fra undervisningen uden View-lag; JSON-svaret erstatter view'et), TypeORM, class-validator, Passport-JWT, bcrypt | ADR-003, ADR-005, ADR-014, ADR-017 |
| Database | PostgreSQL 18 med constraints, transaktioner og låse; migrations, ingen `synchronize` | ADR-004, ADR-007, ADR-016, ADR-022 |
| Webportal | Next.js 16 (App Router), Tailwind CSS | ADR-012, ADR-035 |
| Mobilapp | React Native med Expo, Expo Router (Stack + Tabs), `expo-secure-store`, `expo-symbols` | ADR-013, ADR-037 |
| Drift | Docker Compose, Caddy (HTTPS), GitHub Actions → GHCR → Hetzner | ADR-024, ADR-034 |
| Sammenligning (Databaser 2) | MongoDB 7 og Neo4j 5 med samme bookingfunktionalitet | ADR-032 |

### Lokal installation

Kræver Node 24, npm 11 og Docker (OrbStack). Til mobilappen: Expo Go på telefonen eller en browser.

```bash
git clone --branch feat/fullstack-ai https://github.com/Azwar123456789/campus-booking.git
cd campus-booking                # Full-stack-versionen; main er den afleverede Databaser 2-version
cp .env.example .env            # egne lokale passwords; CORS_ORIGINS=http://localhost:8081 til appen i browseren
npm install
npm run db:up                   # PostgreSQL 18
npm run db:migrate && npm run db:seed
npm run check                   # format, lint, typecheck, unit- og e2e-tests (som CI)
```

| Del | Start | Adresse |
| --- | --- | --- |
| Backend (API) | `npm run start:dev -w @campus-booking/api` | http://localhost:3000/api/health |
| Webportal | `npm run dev -w @campus-booking/web -- -p 3001` | http://localhost:3001 |
| Mobilapp | `cp apps/mobile/.env.example apps/mobile/.env`, derefter `npm run dev:mobile` | Tryk `w` for browser, eller scan QR-koden i Expo Go. På en telefon skal `EXPO_PUBLIC_API_URL` pege på Mac'ens IP-adresse |

Seed-dataenes elever kan findes med `SELECT email FROM users WHERE role = 'student'` (fx i DataGrip som
`campus_readonly`). Databaseverifikationen: `bash scripts/verify-db-exam.sh`; produktionen: `bash scripts/verify-production.sh`.

### Test og kvalitet

| Kommando | Hvad |
| --- | --- |
| `npm run check` | Format, lint, typecheck, unit-tests og e2e-tests mod en rigtig PostgreSQL (samme som CI) |
| `npm test -w @campus-booking/shared` | Unit-tests af den delte pakke (`node --test`) |
| `bash scripts/verify-db-exam.sh` | Hele databaseverifikationen inkl. MongoDB, Neo4j og migrator (Databaser 2) |
| `bash scripts/verify-production.sh` | Røgtest af produktionsmiljøet (API, portal, lukkede porte) |
| Bruno | Elevens flow mod API'et: se [`bruno/README.md`](bruno/README.md) |

CI (GitHub Actions) kører `npm run check`, migrationskontrol og web-build på hver pull request og hvert push til `main`.
Push til `main` deployer ikke; produktionen deployes kun med et `v*`-tag eller manuelt.

### Mappestruktur

```
apps/api/src/        NestJS: ét modul pr. område (auth, lessons, bookings, students, evaluations, staff, ai, …)
  <modul>/           *.controller.ts · *.service.ts · dto/ · entities/ · *.module.ts
  database/          migrations/, seed, databaseroller
apps/api/test/       e2e-tests mod en rigtig PostgreSQL
apps/web/src/        Next.js: app/ (sider pr. rolle: elev, korelaerer, admin), components/, lib/ (API-klient, session)
apps/mobile/src/     Expo: app/ (skærme og navigatorer, Expo Router), components/, lib/ (api, session, token), constants/
packages/shared/     Roller, domæneværdier, API-typer, fejltekster, datoformat + unit tests
bruno/               Bruno-samling til elevens flow
docs/                Arkitektur, beslutninger, krav, database, sikkerhed, performance, drift
infra/               Docker Compose (lokalt og produktion), Caddyfile, server-scripts
scripts/             Verifikation, backup, performance
```

### Navngivning

| Område | Konvention | Eksempel |
| --- | --- | --- |
| Filer og mapper | `kebab-case` | `booking-card.tsx`, `bookings.service.ts` |
| Klasser, komponenter, typer | `PascalCase` | `BookingsService`, `LessonCard`, `LessonView` |
| Variabler og funktioner | `camelCase` | `isPastCancellationDeadline` |
| NestJS | `<navn>.controller.ts`, `<navn>.service.ts`, `<navn>.module.ts`, DTO'er i `dto/` | `book-lesson.dto.ts` |
| Expo Router | Filnavn = rute; `_layout.tsx` = navigator; `(gruppe)` = gruppe uden URL-del; `[id]` = parameter | `(tabs)/(tider)/tid/[id].tsx` |
| Database | Tabeller og kolonner i `snake_case`, tabeller i flertal; constraints `PK_`, `FK_`, `UQ_`, `CHK_`, `EXCL_`, `IDX_`, `TRG_` | `bookings.lesson_id`, `UQ_bookings_active_lesson_student` |
| REST | Ressourcer i flertal, relationer i stien, handlinger som under-ressourcer | `POST /lessons/:id/bookings`, `POST /bookings/:id/cancellation` |
| Git | Conventional Commits på engelsk; branches `feat/…`, `fix/…`, `docs/…`, `chore/…` | `feat(mobile): profile tab` |
| Sprog | Kode og commits på engelsk; brugerflade og dokumentation på dansk | |

### Endpoints

Kontrolleret mod alle 10 controllers 17.12.2026 (37 routes; roller fra `@Roles()` og ejerskabstjek i services).
Alle routes ligger under `/api`, svarer med JSON og kræver `Authorization: Bearer <token>`, undtagen login og health.
Lister er altid paginerede (`page`, `limit` ≤ 100, `hasMore`). Fejl har en maskinlæsbar `error`-kode (fx `LESSON_FULL`):
404 ikke fundet, 403 ikke tilladt, 400 ugyldigt input, 409 brud på en bookingregel.

| Metode | Route | Roller |
| --- | --- | --- |
| GET | `/health` | offentlig |
| POST | `/auth/login` (`portal: student \| staff`) | offentlig |
| GET | `/auth/me` | alle |
| GET | `/lessons?from&to&type&status&instructorId&transmission&onlyAvailable&page&limit` | alle (elever ser kun bookbare) |
| GET | `/lessons/calendar?from&to&instructorId` | instructor (egen), admin |
| POST | `/lessons` (valgfrit `studentId` = book direkte til elev) | instructor, admin |
| PATCH | `/lessons/:id` (kun fremtidige tider uden booking) | lektionens lærer, admin |
| GET | `/lessons/:id/participants` | lektionens lærer, admin |
| POST | `/lessons/:id/completion` · `/lessons/:id/cancellation` | lektionens lærer, admin |
| PUT | `/lessons/:id/bookings/:bookingId/note` | lektionens lærer, admin |
| GET | `/bookings` | student (egne) |
| POST | `/lessons/:lessonId/bookings` | student (for sig selv); lektionens lærer eller admin med `studentId` |
| POST | `/bookings/:id/cancellation` | student |
| GET | `/students?search&mine&status&page&limit` · `/students/:id/profile` | instructor, admin |
| GET | `/students/:id/progress` · `/students/:id/evaluations` | eleven selv, instructor, admin |
| PUT | `/bookings/:id/evaluation` | lektionens lærer, admin |
| GET · POST · PATCH | `/evaluation-areas` | GET: alle · POST/PATCH: admin |
| GET | `/instructors` | alle |
| GET | `/admin/overview` · `/admin/students?search&status&page&limit` | admin |
| POST · GET | `/students/:id/ai-summaries` | POST: instructor, admin · GET: eleven selv, instructor, admin |
| GET · POST | `/mongo/…` og `/neo4j/…`: `lessons`, `lessons/:id/bookings`, `bookings`, `bookings/:id/cancellation`, `students/:id/progress` | som Postgres-routes |

### Brugere og roller

| Rolle | Login | Rettigheder i API'et |
| --- | --- | --- |
| `student` | Mobilappen og portalens elevlogin (`portal: student`) | Egne bookinger, booking og afbestilling, eget fremskridt og egne evalueringer |
| `instructor` | Portalens og mobilappens medarbejderlogin (`portal: staff`) | Oprette tider, egen kalender, deltagere, gennemført/aflyst, noter og evalueringer på egne lektioner |
| `admin` | Portalens personalelogin | Alt for kørelærere på alle lektioner, elevliste, overblik, vurderingsområder |

Rollerne håndhæves i API'et med globale guards (`JwtAuthGuard`, `RolesGuard`, `@Roles()`) og ejerskabstjek i services,
ikke kun i brugerfladen. Databasen har sine egne logins med mindste rettigheder: `campus` (admin), `campus_migrator`
(skema), `campus_app` (API'et; uden `DELETE` og DDL) og `campus_readonly` (DataGrip, rapporter). Se
[`docs/SECURITY.md`](docs/SECURITY.md).

### Anden dokumentation

[`DEVELOPMENT.md`](docs/DEVELOPMENT.md) (arbejdsgang, regler, kommandoer) · [`DATABASE.md`](docs/DATABASE.md) ·
[`DATABASE_TABLES.md`](docs/DATABASE_TABLES.md) (hver tabel: formål, nøgler, hvem der bruger den) ·
[`DATABASER2_SEPARATION.md`](docs/DATABASER2_SEPARATION.md) (aktiv app vs. Databaser 2, forslag) ·
[`SECURITY.md`](docs/SECURITY.md) · [`PERFORMANCE.md`](docs/PERFORMANCE.md) · [`DEPLOYMENT.md`](docs/DEPLOYMENT.md) ·
[`PRODUCT_REQUIREMENTS.md`](docs/PRODUCT_REQUIREMENTS.md) (produktvision og P1/P2) · [`PROJECT_STATUS.md`](PROJECT_STATUS.md)

## For AI

| Fil | Indhold |
| --- | --- |
| [`CLAUDE.md`](CLAUDE.md) | Faste projektregler og arbejdsgang for AI-assistenter (start, under arbejdet, afslutning) |
| [`AGENTS.md`](AGENTS.md) | Samme regler for andre agenter; henviser til `docs/DEVELOPMENT.md` |
| [`apps/mobile/AGENTS.md`](apps/mobile/AGENTS.md) | Expo-specifikt: brug versionsdokumentationen, `npx expo install` |
| `.claude/settings.json` | Claude Code-indstillinger for repoet (ingen automatisk AI-attribution i commits) |
| [`docs/AI_COLLABORATION.md`](docs/AI_COLLABORATION.md) | Processen: lille opgave, branch, AI-forslag, review, tests og CI, PR; log over hvem der gjorde hvad |

**Opsætning:** åbn repoet i Claude Code (eller en anden agent), som læser `CLAUDE.md`/`AGENTS.md` automatisk. Til en
lokal model, som i undervisningen: Ollama + Continue i VS Code (`ollama pull qwen3:8b`, Continue peger på Ollama). Brugen af
Ollama og Continue er ikke dokumenteret endnu. AI-kode
kvalitetssikres på samme måde som al anden kode: typecheck, lint, tests og CI skal være grønne, og udvikleren skal kunne
forklare ændringen, før den merges.
