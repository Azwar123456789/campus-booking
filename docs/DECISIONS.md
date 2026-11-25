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
