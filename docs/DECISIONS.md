# DECISIONS – arkitekturbeslutninger (ADR)

Hver beslutning har kontekst, beslutning, alternativer og konsekvenser. En beslutning ændres kun med en ny ADR,
der erstatter den gamle (og den gamle markeres "Erstattet af ADR-xxx").

---

## ADR-001 – Projektnavn og repository
**Status:** Besluttet 2026-11-25
**Beslutning:** Projekt, mappe og privat GitHub-repo hedder `campus-booking`.

## ADR-002 – Monorepo med npm workspaces
**Kontekst:** Tre apps (API, web, mobil) deler typer (roller, API-svar).
**Beslutning:** Ét repo med `apps/*` og `packages/shared`, styret af npm workspaces.
**Alternativer:** Tre repos (dobbeltarbejde med typer, sværere for censor); Turborepo/Nx (ekstra værktøj uden reel gevinst i denne størrelse).
**Konsekvens:** Én `git clone`, én CI-pipeline. Expo kræver lidt Metro-konfiguration i et monorepo.

## ADR-003 – Modulær monolit i NestJS 11
**Kontekst:** Eksamen bedømmer struktur og kodedesign. NestJS 12 er udkommet (ESM, Vitest), men 11.x får stadig rettelser.
**Beslutning:** NestJS 11 (nyeste 11.x-patch), CommonJS, opdelt i feature-moduler (auth, users, lessons, bookings, progress, health).
Lag: guard → pipe → controller → service → repository.
**Alternativer:** NestJS 12 (nyt modulsystem; TypeORM-entities har kendte problemer med cirkulære imports under ESM); microservices (unødig driftsbyrde).
**Konsekvens:** Matcher undervisningens materiale. Opgradering til 12 kan nævnes som fremtidigt arbejde.

## ADR-004 – PostgreSQL + TypeORM
**Kontekst:** Bookinger kræver stærke garantier mod overlap. Undervisningen har brugt Postgres og TypeORM.
**Beslutning:** PostgreSQL i Docker, TypeORM med migrations (aldrig `synchronize` i produktion).
**Alternativer:** MariaDB (oprindeligt forslag; ingen exclusion constraints), Prisma (ikke i pensum).
**Konsekvens:** Overlap kan forhindres i selve databasen (`EXCLUDE USING gist`), ikke kun i koden.

## ADR-005 – Authentication og authorization
**Kontekst:** Udvikleren har JWT-erfaring fra et tidligere projekt (Next.js, Flask, MariaDB).
**Beslutning:** `@nestjs/jwt`, `@nestjs/passport`, `passport-jwt`, `bcrypt`. `JwtAuthGuard` + `RolesGuard` med `@Roles()`.
Ejerskabstjek i services (en elev kan kun se/aflyse egne bookinger).
**Alternativer:** better-auth (vist i undervisningen; hurtigere, men mere "magi" at forsvare).
**Åbent (Dag 3):** refresh tokens i MVP; token på web i httpOnly-cookie eller Authorization-header. Mobil: `expo-secure-store`.
_Afklaret 2026-11-25 i ADR-017._

## ADR-006 – Én bookingmotor for køretimer og teorihold
**Beslutning:** Én `lessons`-tabel med `type` (`driving`/`theory`) og `capacity` (1 for køretime, fx 20 for teorihold).
**Konsekvens:** Én regel for booking og ét koncept at forsvare.

## ADR-007 – Beskyttelse mod dobbeltbooking i tre lag
1. Service: transaktion + `SELECT … FOR UPDATE` på lektionen, tæl aktive bookinger mod `capacity`, tjek elevens overlap.
2. Database: unik nøgle på `(lesson_id, student_id)` for aktive bookinger (partial index).
3. Database: `EXCLUDE`-constraint, så en lærer ikke kan have overlappende lektioner.
Testes med parallelle requests.

## ADR-008 – Deployment
**Status:** Accepteret som udgangspunkt 2026-11-25; aktuel pris og serveropsætning gennemgås med udvikleren før bestilling (Dag 2).
**Beslutning:** Hetzner CX23 (2 vCPU, 4 GB, x86, Ubuntu 24.04), Docker Compose, Nginx + Let's Encrypt,
images bygget i GitHub Actions og lagt i GHCR, deploy via SSH. Kun port 22/80/443 åbne. DB-port ikke eksponeret;
DataGrip via SSH-tunnel. Basal deploy allerede Dag 2.
**Alternativer:** Byg på serveren (langsomt, ingen rollback); ARM-server CAX11 (kræver multi-arch builds).

## ADR-009 – Subdomæner på eksisterende domæne
**Status:** Besluttet 2026-11-25
**Beslutning:** Udviklerens eksisterende Campus Køreskole-domæne **uden æ/ø/å** hos Simply.com (omtales `<campus-domæne>`
indtil det præcise navn er noteret her). Subdomæner: `booking.` (web), `api.booking.` (API), `app.booking.` (elev-app web-build).
**Regel:** Kun nye A/AAAA-records. Nameservere, MX, SPF/DKIM, e-mail og hjemmesidens records røres ikke.
DNS-ændringer udføres af udvikleren selv med vejledning, og nuværende records dokumenteres (skærmbillede) før ændring.

## ADR-010 – Mobil: udvikling og demonstration
**Kontekst:** Udvikleren har kun iPhone. Expo Go på iOS åbner kun projekter fra egen Expo-konto.
**Beslutning:** Udvikling i Expo Go på iPhone + iOS Simulator. Til censor: Expo web-build på `app.`-subdomænet (primær),
Android APK via EAS Build (sekundær), live-demo på iPhone til eksamen.
**TestFlight:** Fravalgt 2026-11-25 (ingen Apple Developer-medlemskab). Revurderes kun, hvis eksamenskravene gør det nødvendigt.

## ADR-011 – Én fælles kilde til kontekst for Claude-appen og Claude Code
**Status:** Besluttet 2026-11-25
**Kontekst:** Udvikleren bruger både Claude-appen (planlægning, arkitektur, eksamenstræning) og Claude Code (implementering).
**Beslutning:** Projektfilerne i repoet er den eneste sandhed: `CLAUDE.md`, `PROJECT_STATUS.md`, `docs/PLAN.md`,
`docs/DECISIONS.md`, `docs/REQUIREMENTS.md`. Beslutninger fra chatten skrives ind i disse filer, før de gælder.
Claude Code committer; Claude-appen skriver kun i repoet, når udvikleren beder om det, og Claude Code tjekker
`git status` ved sessionens start for at opdage sådanne ændringer.
**Konsekvens:** Ingen kontekst går tabt mellem værktøjer eller sessioner.

## ADR-012 – Web: Next.js App Router, Tailwind CSS, TanStack Query
**Status:** Besluttet 2026-11-25
**Kontekst:** Eksamen kræver Next.js. Web-appen er et internt værktøj for admin og kørelærere med lister, formularer og ugevisning.
**Beslutning:** Next.js 16 med App Router og TypeScript. Tailwind CSS til styling. TanStack Query til data på klienten
(cache, loading/fejl-tilstande, invalidering efter mutationer). Server components bruges til layout og første visning.
**Alternativer:** Kun server components og `fetch` (mindre at lære, men ugevisning og mutationer bliver mere manuelle);
CSS Modules eller et komponentbibliotek (mere kode, eller mere "magi" at forsvare).
**Konsekvens:** Du skal kunne forklare forskellen på server og client components, og hvordan query-invalidering virker.

## ADR-013 – Mobil: Expo Router med tabs, nyeste Expo SDK
**Status:** Besluttet 2026-11-25
**Kontekst:** Expo Go i App Store understøtter kun den nyeste Expo SDK (ADR-010).
**Beslutning:** Expo (nyeste SDK, 58 ved oprettelsen) med Expo Router (filbaseret routing, tabs). Ved test i Expo Go
skal SDK-versionen matche Expo Go-appen.
**Alternativer:** React Navigation direkte (mere opsætningskode; Expo Router bygger selv ovenpå det).
**Web-build:** `web.output = "single"` (en statisk single-page app), så Nginx kan servere den som statiske filer uden en Node-server.
**Konsekvens:** Samme filbaserede routing-tankegang som i Next.js. SDK-opgraderinger kan blive nødvendige før eksamen.

## ADR-014 – Validering af input
**Status:** Besluttet 2026-11-25
**Beslutning:** API'et validerer alt input med `class-validator`/`class-transformer`. Der er én DTO pr. input, og en
global `ValidationPipe` kører med `whitelist`, `forbidNonWhitelisted` og `transform`. Klienterne bruger kun
HTML-validering og viser API'ets fejlbeskeder.
**Alternativer:** Zod-schemas i `packages/shared` (én definition til begge sider, men ét library mere og afviger fra NestJS' standard).
**Konsekvens:** API'et er den eneste sandhed om gyldige data; klientvalidering er kun brugervenlighed.

## ADR-015 – Statusmodel for lektioner og bookinger
**Status:** Besluttet 2026-11-25
**Beslutning:**
- `lessons.status`: `scheduled` · `completed` · `cancelled`.
- `bookings.status`: `booked` · `cancelled` · `completed` · `no_show`.
- "Markér gennemført" sætter lektionen og alle dens `booked`-bookinger til `completed` i én transaktion. Læreren
  kan derefter markere enkelte elever som `no_show`.
- Fremskridt = antal bookinger med status `completed` pr. lektionstype.
**Alternativer:** Kun status på bookinger (så kan en lektion ikke aflyses eller afsluttes som helhed).
**Konsekvens:** Fremmøde på teorihold registreres pr. elev. Status gemmes som Postgres-ENUM.

## ADR-016 – Constraints og samtidighed (supplerer ADR-007)
**Status:** Besluttet 2026-11-25
**Kontekst:** ADR-007 beskytter lektionen, men to samtidige requests fra samme elev på to *forskellige*, overlappende
lektioner ville begge kunne bestå servicens overlap-tjek, fordi hver transaktion låser hver sin lektion.
**Beslutning:**
1. Første migration kører `CREATE EXTENSION IF NOT EXISTS btree_gist`. Lærerens `EXCLUDE`-constraint
   (`instructor_id WITH =, tstzrange(starts_at, ends_at) WITH &&`) gælder kun `WHERE status <> 'cancelled'`.
2. Bookingtransaktionen låser i fast rækkefølge: først **elevens** række i `users` (`SELECT … FOR UPDATE`), derefter
   **lektionen**. Den samme elevs bookinger behandles derfor én ad gangen, og overlap-tjekket ser altid committede data.
   Den faste rækkefølge forhindrer deadlocks.
3. Et partial unique index på `(lesson_id, student_id) WHERE status = 'booked'` (ADR-007 lag 2) beholdes.
4. Testes med parallelle requests: (a) mange elever på samme lektion mod `capacity`, (b) samme elev på to overlappende lektioner.
**Alternativer:** Kopiere lektionens tidsrum ind i `bookings` og lave en `EXCLUDE` på elev + tidsrum (stærkest, men
dobbelt data, som skal synkroniseres, når en lektion flyttes); `pg_advisory_xact_lock(student_id)` (virker, men er
mindre synligt end en rækkelås); isolationsniveau `SERIALIZABLE` (kræver retry-logik ved alle konflikter).
**Konsekvens:** Elevens overlap er beskyttet i servicen med en lås, ikke af en database-constraint. Det skal kunne forklares til eksamen.

## ADR-017 – Tokens, cookies og CSRF
**Status:** Besluttet 2026-11-25 (afklarer ADR-005)
**Beslutning:**
- API'et er stateless og accepterer kun `Authorization: Bearer <JWT>`. Access token gælder **60 minutter**.
  **Ingen refresh tokens i MVP**; derefter logger man ind igen.
- **Web (Next.js):** Login går via Next.js-serveren, som gemmer JWT'en i en cookie med `HttpOnly`, `Secure`,
  `SameSite=Lax` og `Path=/` samt `Max-Age` 3600. Browserens kald går til Next.js' egne route handlers, som tilføjer
  Bearer-headeren og kalder API'et. JavaScript i browseren kan derfor ikke læse tokenet (beskytter mod XSS-tyveri).
- **CSRF på Next.js-laget:** (1) `SameSite=Lax` sender ikke cookien med ved POST fra andre sites. (2) Alle
  ikke-GET-route-handlers afviser requests, hvis `Origin` ikke er web-appens egen origin. (3) GET-requests ændrer aldrig
  data. (4) Server Actions har Next.js' indbyggede Origin-tjek.
- **Mobil native:** `expo-secure-store`. **Elev-app web-build:** `sessionStorage` (forsvinder, når fanen lukkes),
  og token sendes som Bearer direkte til API'et. API'ets CORS tillader kun web- og app-subdomænerne.
**Alternativer:** API'et sætter selv cookien (kræver CSRF-tokens i API'et for alle klienter); refresh tokens med
rotation (mere sikkerhed og brugervenlighed, men mere kode at bygge og forsvare); `localStorage` på web (overlever
lukning, men XSS kan læse det).
**Konsekvens:** Kendt og accepteret risiko: XSS i elev-appens web-build kan læse tokenet i op til 60 min. Det dæmpes af
React's escaping, den korte levetid og CORS.

## ADR-018 – Bookingregler som konfiguration
**Status:** Besluttet 2026-11-25 (foreløbige værdier)
**Beslutning:** Reglerne læses fra miljøvariabler, som valideres ved opstart med `@nestjs/config`:
`BOOKING_CANCELLATION_HOURS=24` og `BOOKING_MAX_ACTIVE_DRIVING=3` (aktive, fremtidige køretimer pr. elev).
Værdierne rettes, når køreskolens rigtige regler kendes.
**Alternativer:** Hårdkodede konstanter (kræver ny deploy for at ændre); regler i databasen med admin-UI (overengineering for MVP).

## ADR-019 – Teststrategi
**Status:** Besluttet 2026-11-25
**Beslutning:** Jest til unit-tests (forretningsregler i services) og Jest med Supertest til e2e-tests mod en separat
test-database i Docker Compose. Samtidighed testes med `Promise.all` over parallelle requests. CI kører lint, typecheck og test.
**Alternativer:** Testcontainers (ét værktøj mere); Vitest (ikke standard i NestJS 11).

## ADR-020 – Kodekvalitet og delt pakke i monorepoet
**Status:** Besluttet 2026-11-25
**Beslutning:**
- **Prettier** (én fælles konfiguration i roden) formaterer al kode, så diffs kun viser reelle ændringer.
- **ESLint** pr. app med den konfiguration, som NestJS-, Next.js- og Expo-skabelonerne leverer (hver platform har sine regler).
- **TypeScript** (`strict`) i den version, hver skabelon pinner: 5.9 i api, web og shared, 6.0 i mobile (Expo SDK 58).
  Hver workspace har et `typecheck`-script (`tsc --noEmit`). TypeScript 7 fravælges indtil videre, fordi værktøjerne
  (typescript-eslint, ts-jest) endnu ikke understøtter det fuldt ud.
- **`packages/shared`** (`@campus-booking/shared`) kompileres med `tsc` til CommonJS og `.d.ts` i `dist/`, så NestJS
  (CommonJS), Next.js og Metro kan bruge den uden ekstra konfiguration. Den bygges før typecheck og test.
  Roller defineres som `as const`-objekt og union-type i stedet for TypeScript-`enum`, så værdierne også kan bruges i TypeORM.
**Alternativer:** Én fælles ESLint-konfiguration for alle tre platforme (mange undtagelser); kildekode-import af
`shared` via path aliases (kræver opsætning i tre forskellige build-værktøjer).
