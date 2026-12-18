# DECISIONS – arkitekturbeslutninger (ADR)

Hver beslutning har kontekst, beslutning, alternativer og konsekvenser. En beslutning ændres kun med en ny ADR,
der erstatter den gamle (og den gamle markeres "Erstattet af ADR-xxx").

---

## ADR-001 – Projektnavn og repository
**Status:** Besluttet 2026-11-25
**Beslutning:** Projekt, mappe og privat GitHub-repo hedder `campus-booking`.
_Ændret 2026-12-18: repoet er gjort offentligt, fordi underviseren krævede det til Full-stack-afleveringen. Hele historikken
blev kontrolleret for hemmeligheder først (`SECURITY.md`)._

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
_Ændret: serveren blev en CPX22 i Helsinki (ADR-026), og Nginx + Let's Encrypt blev erstattet af Caddy (ADR-034)._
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
**Status:** Besluttet 2026-11-25. _Delvist ændret i praksis (noteret 2026-12-17): TanStack Query blev aldrig indført. Portalen
bruger `fetch` gennem `apps/web/src/lib/api.ts` og en lille `useApi`-hook, samme valg som mobilappen (ADR-037). Next.js og
Tailwind gælder uændret._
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

## ADR-021 – Datamodel: nøgler, deaktivering og PostgreSQL 18
**Status:** Besluttet 2026-11-26 (D1-D3)
**Beslutning:**
- Primærnøgler er UUID'er genereret i databasen (`gen_random_uuid()`), så ID'er i URL'er ikke kan gættes ved at tælle op.
- `users.is_active` (boolean) bruges til at deaktivere brugere. Brugere med bookinghistorik slettes ikke.
- PostgreSQL 18 (`postgres:18`). Volumen monteres på **`/var/lib/postgresql`** og ikke på `/var/lib/postgresql/data`.
  Fra version 18 ligger data i en versionsbestemt undermappe (`/var/lib/postgresql/18/docker`), og imagets `VOLUME`
  er `/var/lib/postgresql`. En forkert mount ville placere data uden for volumen, så de forsvinder med containeren.
- Alle tidspunkter er `timestamptz` (UTC).
**Alternativer:** Heltals-ID'er (enklere at læse, men kan gættes); hård sletning (mister historik og fremskridt);
PostgreSQL 17 (understøttes længe, men 18 er nyeste stabile).

## ADR-022 – Migrations og seed-data
**Status:** Besluttet 2026-11-26 (D4-D5)
**Beslutning:**
- TypeORM-migrations er den eneste måde at ændre skemaet på (`synchronize: false` overalt, ADR-004).
  `EXCLUDE`-constraint, partial unique index og `btree_gist` skrives i hånden i migrationen, fordi TypeORM ikke kan generere dem.
  _Præcisering 2026-11-26 (Dag 2a):_ TypeORM kan faktisk beskrive `EXCLUDE` (`@Exclusion`) og partial indexes (`@Index({ where })`),
  men ikke extensions. Den første migration er alligevel skrevet helt i hånden, så hver constraint er læsbar.
  Entities erklærer de samme constraints, og `migration:check` (også i CI) fejler, hvis entities og migrations er uenige.
- _Præcisering 2026-11-26:_ Migrations gør ændringer kontrollerede og reviewbare, men **garanterer ikke mod datatab**.
  Data beskyttes af review af SQL'en, tests, `pg_dump` før `migration:run` ved deploy, ændringer i små bagudkompatible trin
  og intet `migration:revert` i produktion uden backup og udviklerens ok (se `docs/DATABASE.md`).
- Ved deploy kører en engangscontainer `migration:run`, før API'et starter. Fejler migrationen, startes den nye version ikke.
- Seed-data er udelukkende fiktive og køres kun med en manuel kommando: lokalt efter behov og én gang i produktion til
  demo-brugere. Seed køres aldrig automatisk ved deploy.

## ADR-023 – Serverhærdning
**Status:** Besluttet 2026-11-26 (D7)
**Beslutning:** En `deploy`-bruger med sudo og login kun med SSH-nøgle. Password-login og root-login slås fra.
UFW tillader kun 22, 80 og 443. Automatiske sikkerhedsopdateringer (`unattended-upgrades`). Ingen fail2ban, fordi
login kun med nøgle er tilstrækkeligt.
**Krav til rækkefølgen:** `deploy`-brugerens SSH-login og `sudo` verificeres i en **ny** session, mens root-sessionen
stadig er åben. Først derefter slås root- og password-login fra. Til sidst verificeres det, at root-login nu afvises.
**Konsekvens:** Udvikleren kan ikke låse sig selv ude. Hetzners webkonsol er nødadgang.

## ADR-024 – Deploy-pipeline, GHCR og rollback
**Status:** Besluttet 2026-11-26 (D6, D8, D9)
**Beslutning:**
- Dag 2 deles i to PR'er: (a) database, seed og Compose lokalt; (b) server, Nginx, HTTPS og deploy.
- GitHub Actions bruger et separat ed25519-nøglepar kun til deploy. Den private nøgle ligger i GitHub Secrets.
- Images forbliver private i GHCR. Deploy-jobbet logger serveren ind med jobbets kortlivede `GITHUB_TOKEN`
  (`packages: read`). Der ligger ingen permanent token på serveren.
- Images tagges med commit-SHA (og `latest`). Rollback betyder at deploye et tidligere SHA-tag igen.
**Verifikation (PR b):** (1) Et pull fra serveren uden login afvises, og et pull i deploy-jobbet lykkes.
(2) Der gennemføres en rigtig rollback til et tidligere tag, og `/api/health` viser den gamle version.
**Alternativer:** Offentlige images (enklere, men koden bliver synlig); en permanent PAT på serveren (en hemmelighed med lang levetid).

## ADR-025 – HTTPS med Let's Encrypt
**Status:** Besluttet 2026-11-26 (D10). **Erstattet af ADR-034** (2026-12-07): Caddy henter og fornyer certifikaterne selv.
**Beslutning:** Certbot i en container med webroot-metoden udsteder et certifikat, der dækker `booking.`, `api.booking.`
og `app.booking.`. Fornyelse kører automatisk to gange i døgnet, og Nginx genindlæses efter en fornyelse.
**Verifikation (PR b):** `certbot renew --dry-run` skal lykkes, og fornyelsesjobbet skal være aktivt.
**Åbent:** e-mail til Let's Encrypt (afklares inden PR b).

## ADR-026 – Server, DNS og backup uden for serveren
**Status:** Besluttet 2026-11-26 (D11-D12). Supplerer ADR-008 og ADR-009.
**Beslutning:**
- Hetzner CX23 med Ubuntu 24.04, placering Falkenstein eller Nürnberg, udviklerens `id_ed25519.pub` tilføjet ved
  oprettelsen og både IPv4 og IPv6. Udvikleren bestiller selv, efter at den aktuelle pris er godkendt.
- Hetzners egen server-backup fravælges. I stedet laves `pg_dump` (Dag 8), og backuppen **skal også opbevares uden for
  serveren**, så den overlever, hvis serveren går tabt. Hvor den opbevares (fx Hetzner Storage Box eller udviklerens Mac)
  besluttes Dag 8 sammen med pris og kryptering. Gendannelse testes.
- DNS: Udvikleren tager først et skærmbillede af de nuværende records hos Simply.com og opretter derefter A- og AAAA-records
  for de tre subdomæner. Ingen andre records røres.
- _Opdatering 2026-12-07:_ Oprettet som **CPX22** (2 AMD vCPU, 4 GB RAM, 80 GB SSD, AMD64) i **Helsinki** med Ubuntu 24.04.5.
  CX23 var ikke tilgængelig, og Helsinki var billigere end Falkenstein og Nürnberg. CPX22 har samme RAM og arkitektur
  (AMD64), så images bygget til `linux/amd64` virker uændret. Latens fra Danmark til Helsinki (ca. 20–30 ms) er uden betydning
  for et API. Serveren bruges som udgangspunkt kun i 14 dage (eksamen 12/12 og aflevering 18/12) og slettes derefter;
  backups hentes ned først. Hetzner Cloud Firewall `campus-booking-firewall` tillader TCP 22, 80, 443 og ICMP; `ufw` på
  serveren gør det samme (forsvar i lag). Opgradering sker kun, hvis målingerne (`infra/server/stats.sh`) viser behov.

## ADR-027 – Auth som standard, fejlkoder og bookingendpoints
**Status:** Foreslået 2026-12-02 (afventer udviklerens review i PR). Uddyber ADR-005 og ADR-017.
**Beslutning:**
- `JwtAuthGuard` og `RolesGuard` registreres **globalt** (`APP_GUARD`). Alle routes kræver et gyldigt token, medmindre de
  er markeret `@Public()` (kun `POST /api/auth/login` og `GET /api/health`). Glemmer man en decorator, er routen lukket.
- JWT signeres med HS256 og `JWT_SECRET` (mindst 32 tegn, valideres ved opstart). Payload er kun `sub` (bruger-id) og `role`.
  Ingen databaseopslag pr. request. Konsekvens: en deaktiveret bruger har adgang, til tokenet udløber (max 60 min).
- Login giver **samme 401-besked** for ukendt e-mail, forkert password og deaktiveret bruger, og ukendte e-mails sammenlignes
  med et dummy-hash, så svartiden ikke afslører, hvilke e-mails der findes. Password max 72 tegn (bcrypt-grænse).
- Bookingservicen kaster `BookingError` med en kode. `BookingErrorFilter` oversætter: ikke fundet → 404, forkert rolle → 403,
  alle forretningsregler → 409 med `error`-kode, som klienterne kan vise deres egen tekst ud fra.
- En anden elevs booking svarer 404 og ikke 403, så API'et ikke afslører, at ID'et findes.
- Endpoints (elev): `GET /api/bookings`, `POST /api/lessons/:lessonId/bookings`, `POST /api/bookings/:id/cancellation`.
  Aflysning er ikke `DELETE`, fordi rækken bevares med status `cancelled` (ADR-015). Elevens id tages altid fra tokenet.
**Alternativer:** Guards pr. controller (let at glemme én); opslag af brugeren ved hver request (fanger deaktivering med det
samme, men koster en query pr. request); `PATCH /api/bookings/:id` med `{ status }` (mere generelt, men åbner for andre statusskift).
**Versioner:** `@nestjs/jwt` og `@nestjs/passport` holdes på hovedversion **11** som resten af `@nestjs/*`. Version 12 er
kun udgivet som ES-moduler til NestJS 12 og kan ikke indlæses af vores CommonJS-build og Jest (opdaget 2026-12-02,
`Must use import to load ES Module`). Opgradering sker samlet, når hele NestJS opgraderes.
**Kendt mangel:** Ingen rate limiting på login endnu (fx `@nestjs/throttler`). Vurderes Dag 9.

## ADR-028 – Databaselogins efter least privilege
**Status:** Besluttet 2026-12-07. Krav i projektbeskrivelsen (admin-konto + app-konto med mindste rettigheder).
**Kontekst:** API'et forbandt som `campus`, som er `POSTGRES_USER` og dermed superbruger. Med den adgang kan en angriber,
der overtager API'et, slette tabeller og med `COPY ... TO PROGRAM` køre kommandoer på serveren (Database Security: "GRANT ALL").
**Beslutning:** Fire logins, oprettet og vedligeholdt af `npm run db:roles` (idempotent, kører også efter hver migration):

| Login | Rettigheder | Bruges af |
| --- | --- | --- |
| `campus` (admin) | Superbruger | Kun `db:roles` og nødstilfælde |
| `campus_migrator` | Ejer skemaet: DDL, extensions (`CREATE` på databasen) | Migrations, seed, testopsætning |
| `campus_app` | `SELECT`, `INSERT`, `UPDATE`. Ingen `DELETE`, `TRUNCATE`, DDL eller adgang til migrationsloggen. `lock_timeout` 3 s, `statement_timeout` 5 s | Det kørende API |
| `campus_readonly` | `SELECT`, sessionen er read-only | DataGrip, rapporter, NoSQL-migratorens kilde |

- `REVOKE ALL ON DATABASE ... FROM PUBLIC` og `REVOKE CREATE ON SCHEMA public FROM PUBLIC`: ingen arv fra `PUBLIC`.
- `ALTER DEFAULT PRIVILEGES FOR ROLE campus_migrator`: nye tabeller fra fremtidige migrations får automatisk de samme rettigheder.
- Eksisterende objekter, som admin har oprettet, overdrages til migratoren (`ALTER ... OWNER TO`), så skiftet sker uden at slette data.
- Ingen `DELETE`, fordi domænet aldrig sletter: brugere deaktiveres, bookinger aflyses (ADR-015, ADR-021).
- TypeORM's `installExtensions` er slået fra; kun migrationer opretter extensions.
**Alternativer:** Én bruger med begrænsede rettigheder (så kan migrations ikke køre uden at give appen DDL); Row Level Security
(ejerskab håndhæves allerede i servicen; RLS ville kræve, at brugerens id sættes på hver forbindelse); kolonnerettigheder på
`password_hash` (overvejes, når der kommer et skift-password-endpoint).
**Konsekvens:** To connection strings i produktion. Testene beviser rettighederne (`test/privileges.e2e-spec.ts`), og bookingtestene
kører servicen med app-login, så `SELECT ... FOR UPDATE` er vist at virke med de begrænsede rettigheder.

## ADR-029 – Lektionsmodul: liste, gennemførelse, noter og fremskridt
**Status:** Besluttet 2026-12-07.
**Beslutning:**
- `GET /api/lessons` er altid pagineret (`limit` max 100) og filtrerer på periode (max 92 dage), type, status, lærer og
  ledige pladser. Elever ser kun planlagte, fremtidige lektioner. Listen er én parametriseret SQL-sætning, fordi det er
  den query, indexanalysen handler om (`docs/PERFORMANCE.md`). Svaret har `hasMore` (én række mere end sidestørrelsen
  hentes) i stedet for et total, fordi et total med `count(*) OVER ()` gjorde listen 30 gange langsommere (PERFORMANCE.md, E6; genmålt
  2026-12-09 med 90-minutters køretider: ca. 18 gange, median 7,839 mod 0,444 ms).
- `POST /api/lessons/:id/completion` er én transaktion over `lessons` og `bookings`: lektionen låses (`FOR UPDATE`),
  sættes til `completed`, og alle aktive bookinger bliver `completed` eller `no_show` (Transactions-øvelse 9).
  Låserækkefølge: kun lektionen låses eksplicit; bookingrækkerne låses af `UPDATE`. En samtidig booking låser elev → lektion
  og venter på lektionen, så der opstår ingen cyklus.
- `POST /api/lessons/:id/cancellation` aflyser lektion og aktive bookinger i én transaktion (`cancelled_at` sættes, så
  `CHK_bookings_cancelled_at_matches_status` holder).
- `bookings.instructor_note` (max 1000 tegn) må kun udfyldes, når bookingen er `completed` eller `no_show`
  (`CHK_bookings_note_after_lesson`). Noterne er input til AI-opsummeringen (ADR-030).
- Fremskridt læses fra viewet `student_progress`. Det gemmes aldrig (3NF) og kan bruges af read-only-loginet og DataGrip.
- Forretningsfejl er koder (`BookingError`), som `BookingErrorFilter` oversætter til 400/403/404/409/503.
**Alternativer:** `DELETE` af aflyste lektioner (mister historik); keyset-pagination (`WHERE (starts_at, id) > (...)`) er hurtigere
på dybe sider, men offset er enklere for en kalender med få sider; materialiseret view for fremskridt (kræver opdatering og
giver forældede tal); TypeORM `@ViewEntity` (gemmer viewdefinitionen i `typeorm_metadata` og gør `migration:check` skrøbelig).

## ADR-031 – Syntetiske testdata i realistisk mængde
**Status:** Besluttet 2026-12-07. Krav: ≥ 20 rækker pr. entitet (projektbeskrivelsen), ≥ 100 (Introduction-slides).
**Beslutning:** `seed-data.ts` genererer data deterministisk (seedet PRNG, også UUID'er), relativt til dags dato:
164 brugere (2 admins, 12 kørelærere, 150 elever), 150 elevprofiler, ca. 2.400 lektioner over 6 uger bagud og 3 uger frem
og ca. 2.100 bookinger med ca. 900 lærernoter. Tallene for admins og lærere følger en rigtig køreskoles størrelse;
kravet om 100 er opfyldt for `users`, `student_profiles`, `lessons` og `bookings`.
- Data overholder alle constraints og også de regler, kun servicen håndhæver: ingen overlap for elever, kapacitet, højst
  3 kommende køretimer pr. elev, noter kun efter lektionen. Det er kontrolleret med SQL efter indlæsning.
- Indsættes i bidder á 500 rækker i én transaktion som `campus_migrator`. `SEED_RESET=true` tømmer tabellerne først.
- MongoDB og Neo4j seedes ikke selvstændigt: de fyldes af migratoren fra Postgres (Introduction s. 23).
**Alternativer:** Faker-biblioteket (en afhængighed mere og ikke deterministisk uden ekstra opsætning); AI-genererede data
(foreslået i slides, men giver ikke garanteret gyldige data, og reglerne skal alligevel håndhæves i kode); `generate_series` i
SQL (bruges til performance-datasættet, men giver urealistiske navne og forløb).

## ADR-030 – AI-opsummering af elevforløb, gemt i databasen
**Status:** Besluttet 2026-12-07. Krav fra Introduction s. 28 ("AI + Databases").
**Beslutning:**
- `POST /api/students/:id/ai-summaries` (lærer, admin) læser elevens fremskridt og de seneste 15 gennemførte lektioner med
  lærernoter, sender dem til en model og gemmer svaret i `ai_student_summaries` med udbyder, model, antal kilder, hvem der
  bad om det og hvornår. `GET` viser historikken; en elev ser kun sin egen. Rækker opdateres aldrig: historikken bevares.
- Slidets fem trin: query data → send til AI → generér → gem → brug som andre data.
- **Ingen transaktion omkring AI-kaldet** (Transactions: "avoid external calls inside transactions"). Et kald kan tage
  sekunder; inde i en transaktion ville det holde låse og en forbindelse fra poolen. Læsning og `INSERT` er hver ét statement.
- **Dataminimering:** prompten indeholder ingen navne, e-mails, telefonnumre eller id'er, kun datoer, lektionstype og noter.
  Testet i `student-summary.prompt.spec.ts`.
- **Udbyder via interface:** `AI_PROVIDER=ollama` (lokal model, gratis, ingen data forlader maskinen; udvikling),
  `openai` (enhver OpenAI-kompatibel API; kræver nøgle), `fake` (deterministisk; tests og CI) eller `disabled` (503).
  Slidet: lokal model i udvikling, ekstern eller slået fra i produktion. Kald med `fetch` og timeout, ingen ekstra pakker.
- Fejl fra modellen bliver 503 `AI_UNAVAILABLE`; ingen data gemmes.
**Alternativer:** Generere ved hver læsning (dyrt, og svaret ændrer sig hver gang; slidet kræver, at resultatet gemmes);
baggrundsjob efter hver gennemført lektion (giver altid en frisk opsummering, men kræver en kø; overvejes senere);
OpenAI's SDK (en afhængighed mere for ét HTTP-kald).
**Konsekvens:** Opsummeringen er et forslag til læreren, ikke en vurdering, som systemet handler på. Modellen kan tage fejl,
og det står i prompten, at den kun må bruge de oplysninger, den får.

## ADR-032 – MongoDB og Neo4j med samme funktionalitet som Postgres
**Status:** Besluttet 2026-12-07. Krav: projektbeskrivelsen (design i 2 andre teknologier) og Introduction s. 24–29
(samme funktionalitet i relationel, dokument og graf).
**Beslutning:**
- Postgres er fortsat system of record: login, brugere og administration af lektioner. MongoDB og Neo4j fyldes af migratoren
  (ADR-033) og har elevens kerneflow: se lektioner, booke, aflyse, se egne bookinger og fremskridt under `/api/mongo` og `/api/neo4j`.
  Samme JWT, samme id'er, samme svarformat og samme bookingregler (`BOOKING_RULES`).
- MongoDB: lektioner indlejrer bookinger (begrænset af `capacity`) og et snapshot af lærerens navn; `bookedCount` er afledt og
  opdateres i samme atomare opdatering. Booking = transaktion, der først skriver elevens dokument (giver write conflict ved
  samtidige bookinger fra samme elev; `withTransaction` prøver igen) og derefter en betinget `updateOne` på lektionen.
- Neo4j: `BOOKED` er en relation med properties. Booking = `executeWrite` med skrivelåse på elev- og lektionsnoden i fast
  rækkefølge (som ADR-016).
- Docker Compose-profil `nosql`: `mongo:7` som replica set med én node (multi-document transaktioner kræver det; key file til
  intern autentificering) og `neo4j:5-community`. Porte kun på `127.0.0.1`.
- Least privilege i MongoDB: custom role `campusApp` med `find`, `insert`, `update` på de tre collections (ingen `remove`,
  `drop` eller index-administration); `campus_migrator` har `readWrite` + `dbAdmin`. Neo4j Community har kun én bruger;
  RBAC kræver Enterprise (Database Security s. 38).
- Modulerne er valgfri: uden `MONGODB_URI`/`NEO4J_URI` starter API'et, og endpoints svarer 503.
**Alternativer:** Kun design på papir (opfylder projektbeskrivelsen, men ikke slides' krav om samme funktionalitet); MongoDB med
en `bookings`-collection og referencer (ligner tabellen, men mister fordelen ved atomare opdateringer på ét dokument); Mongoose
og OGM til Neo4j (mere magi; de officielle drivere viser forespørgslerne direkte); én generisk repository-abstraktion over tre
databaser (som Spring Data i NoSQL-slidesene; skjuler netop de forskelle, eksamen handler om).
**Konsekvens:** Reglen om at læreren ikke dobbeltbookes findes kun i Postgres (`EXCLUDE`). Lektioner oprettes derfor kun i
Postgres. Tests: `test/nosql.nosql-spec.ts` (kræver `npm run nosql:up`; ikke i CI).

## ADR-033 – Migrator: Postgres → MongoDB og Neo4j
**Status:** Besluttet 2026-12-07. Krav: Introduction s. 26–27 (migration flow) og projektbeskrivelsen (migrationsproces).
**Beslutning:** CLI i `src/migrator` (`npm run nosql:migrate`): extract som `campus_readonly` i én `REPEATABLE READ READ ONLY`
transaktion → transform med rene funktioner → load med indexes/constraints først og idempotent upsert/`MERGE` i bidder →
fjern det, der ikke findes i kilden → validér antal, status, afledte felter og stikprøver. Afvigelse giver exit-kode 2.
Ingen distribueret transaktion; korrekthed via idempotens og validering. Detaljer i `ALTERNATIVES.md`, afsnit 5.
**Alternativer:** Egen app/workspace (mere opsætning; samme afhængigheder som API'et); `mongoimport`/`neo4j-admin import`
(ingen transformation eller validering); change data capture fra WAL (robust løbende sync, men overkill for en engangsmigrering).

## ADR-034 – Produktion: Caddy, delte hemmeligheder og deploy-script
**Status:** Besluttet 2026-12-07. Erstatter Nginx + Certbot fra ADR-008 og ADR-025.
**Beslutning:**
- **Caddy** som reverse proxy: henter og fornyer Let's Encrypt-certifikater automatisk. Én container og én konfigurationsfil
  i stedet for Nginx, Certbot, webroot og et fornyelsesjob.
- **To env-filer på serveren:** `api.env` (kun appens login, JWT-secret, AI) mountes i API-containeren; `.env` (admin,
  migrator, read-only, MongoDB-root) bruges af database-containerne og af engangsopgaver med `docker compose run -e`.
  En angriber, der overtager API'et, finder ikke admin-passwordet i dens miljø (ADR-028).
- **`deploy-on-server.sh`:** backup → pull → roller → migrations → roller → start, med `set -e`, så et fejlet trin stopper deployet.
- Images bygges i Actions til `linux/amd64` (multi-stage, kun produktionsafhængigheder og kompileret JavaScript i det
  endelige image, kører som `node`, ikke root). MongoDB og Neo4j kan slås til med `DEPLOY_PROFILES="--profile nosql"`.
**Alternativer:** Nginx + Certbot (mere kontrol, flere dele); Traefik (automatiske certifikater, men konfiguration via labels);
én `.env` til alt (enklere, men API'et ville kende alle passwords).
**Konsekvens:** ADR-025's verifikation (`certbot renew --dry-run`) erstattes af Caddys egen fornyelse; tjek certifikatet med
`curl -vI https://…`.


## ADR-035 – Bookingportal, gear og smileyevalueringer (P0)
**Status:** Besluttet 2026-12-07. Se docs/PRODUCT_REQUIREMENTS.md.
**Beslutning:**
- **Én Next.js-app med tre roller** (`/elev`, `/korelaerer`, `/admin`) i stedet for tre portaler og en mobilapp. Siderne
  er klientkomponenter, der kalder det eksisterende API; ingen forretningslogik i web-laget.
- **Samme origin:** Caddy sender `booking.campuskoreskole.dk/api/*` til API'et (lokalt en Next-rewrite). Ingen CORS, og
  tokenet sendes aldrig til en anden vært. Token i sessionStorage (ingen CSRF; risiko ved XSS, som React-escaping og
  ingen tredjepartsscripts begrænser). httpOnly-cookie er P2.
- **To logins, ét endpoint:** `portal: 'student' | 'staff'` i login. Forkert portal giver samme 401 som forkert password,
  så svaret ikke afslører en e-mails rolle.
- **Gear:** tiden tilbyder `manual`, `automatic` eller `both` (`lessons.transmission`, CHECK: kun kørelektioner); bookingen
  gemmer, hvad eleven kører i (`bookings.transmission`). En køretid har kapacitet 1, så en booking i den ene geartype
  optager tiden for den anden uden ekstra regel. En `cars`-tabel er udskudt til P2; med den peger lektionen på en bil, og
  dobbeltbooking af biler forhindres med EXCLUDE.
- **Elevens bookingtider:** elever booker kun køretider med start 08.00–17.00 dansk tid. Én ren funktion i
  `@campus-booking/shared` bruges af API'ets tre bookingveje og af portalen, så reglen ikke kan komme ud af trit.
- **Evaluering som tre tabeller:** områder (referencedata), én evaluering pr. booking, én score pr. område. Normaliseret
  frem for fem faste kolonner, så administratoren kan tilføje områder uden migration. Et område kan ikke omdøbes
  (trigger), kun deaktiveres, så gamle scorer bevarer deres betydning. Evaluering kræver en gennemført booking, men er
  adskilt fra gennemførelsen og fra en kommende modulgodkendelse.
- **Upsert i stedet for DELETE + INSERT** ved ny evaluering: app-loginet har fortsat ingen DELETE-ret.
**Alternativer:** JSONB-kolonne med scorer (fleksibel, men ingen FK til området og ingen CHECK pr. score); fem kolonner
på `bookings` (enkelt, men kræver migration for hvert nyt område); separate apps pr. rolle (mere kode, samme API).
**Konsekvens:** NoSQL-modellerne får `transmission`; evalueringer forbliver i Postgres.

## ADR-036 – Progression i lektioner à 45 min, 90-minutters køretider og personalekalender
**Status:** Besluttet 2026-12-07.
**Kontekst:** En almindelig køretime er nu 90 minutter (ejerens beslutning), men `student_progress` talte bookinger, mens
målet (`driving_lessons_goal`) er et antal lektioner à 45 minutter, som i den officielle uddannelse. En elev med fem
90-minutters køretimer stod derfor til 5 af 26 i stedet for 10 af 26. Seed-data havde 45-minutters tider kl. 07–15.
**Beslutning:**
- Migration `ProgressCountsLessons1796800000000`: `driving_completed` = summen af hele 45-minutters enheder
  (`floor(varighed / 45 min)`) for gennemførte køretimer. `CREATE OR REPLACE VIEW` med samme kolonner, så API'et er uændret.
  MongoDB-pipelinen (`$floor` af varigheden) og Neo4j-forespørgslen (`duration.inSeconds`) regner på samme måde, så de tre
  databaser stadig giver samme svar. Teori tælles fortsat pr. gennemført hold.
- Seed: køretider på 90 minutter med start 08.00–15.30 (vintertid), inden for elevernes bookingtider. Samme PRNG og regler.
- `GET /api/lessons/calendar` (kørelærer: egen uge; admin: én eller alle): lektioner med deltagere i én forespørgsel
  (`json_agg`), så kalenderen kan vise elevens navn og historisk fremmøde i stedet for "0/1 booket". Kun Postgres: det er
  en produktvisning, ikke en del af databasesammenligningen.
**Alternativer:** gemme antal lektioner på bookingen (dobbelt data, kan komme ud af trit med tiderne); tælle bookinger og
omregne målet (forkert, når der findes 45-minutters ekstra kørsel); hente deltagere pr. lektion i kalenderen (N+1 kald).

## ADR-037 – Mobilapp for elever (Full-stack, etape 1)
**Status:** Besluttet 2026-12-09 af udvikleren.
**Kontekst:** Full-stack-eksamen kræver en mobil frontend i React Native ved siden af Next.js-portalen. De to frontends må
have forskellige roller. Løsningen skal bygge på undervisningens teknologier, så udvikleren selv kan forklare og ændre den.
**Beslutning:**
- **Kun elever** bruger appen; kørelærere og administration bruger webportalen. Login sender `portal: 'student'`, så et
  personalelogin får samme 401 som en forkert adgangskode.
- **Expo, TypeScript og Expo Router** med strukturen fra undervisningens tab-øvelse: root Stack (login eller elevområde,
  styret af `Stack.Protected`), Tab Navigator (Tider, Mine bookinger, Fremskridt) og en nested Stack i Tider (liste →
  detaljer med route parameters). `useFocusEffect` genindlæser listen, når skærmen kommer i fokus.
- **Almindelig `fetch`** gennem én API-klient (`src/lib/api.ts`) og React state/context. Ingen TanStack Query eller
  Redux; appen har få skærme, og API'et ejer al forretningslogik.
- **Fælles typer:** API'ets svarformer, fejltekster og datoformatering ligger i `@campus-booking/shared` og bruges af
  både portal og app, så de ikke kan komme ud af trit.
- **Token:** på iOS/Android i `expo-secure-store` (Keychain/Keystore). SecureStore findes ikke i browseren, så
  web-buildet bruger `sessionStorage` som portalen (`token-storage.web.ts`; Metro vælger filen efter platform).
- **CORS kun til udvikling:** `CORS_ORIGINS` (fx `http://localhost:8081`) lader app'en i browseren kalde API'et lokalt.
  Ikke sat i produktion, så produktionen er uændret; en native app bruger ikke CORS.
**Alternativer:** React Navigation direkte (undervist, men Expo Router er Expos anbefalede standard og bygger på det);
TanStack Query (cache og retry, men mere at forklare uden et konkret behov); `localStorage` på web (overlever lukning af
fanen, men ligger længere tid til rådighed for et injiceret script); httpOnly-cookie (bedst mod XSS, men kræver
cookie-login og CSRF-beskyttelse i API'et – P2).
**Konsekvens:** Appen genbruger de eksisterende endpoints uden ændringer. Distribution til censor (web-build og
Android-APK) afgøres i en senere etape.

**Tilføjelse, etape 2 (2026-12-09):**
- **Data hentes ved fokus:** én lille hook, `useApi(path)`, henter data med `useFocusEffect`, når skærmen kommer i fokus,
  og igen når stien ændres (nye filtre). Kun det nyeste svar må opdatere skærmen. Lister er derfor opdaterede efter en
  booking eller afbestilling uden en cache som TanStack Query.
- **Bekræftelse:** bookingskærmen er selv bekræftelsestrinnet ("Bekræft booking"). Afbestilling sker i to tryk på
  bookingkortet. `Alert.alert` er fravalgt, fordi den ikke virker i web-buildet.
- **Forretningsregler bliver i API'et:** appen viser fristen for afbestilling og elevens bookingtider ud fra de fælles
  funktioner i `@campus-booking/shared`, men API'et afgør altid og svarer med en fejlkode, som appen oversætter.

**Tilføjelse, etape 3 (2026-12-09):**
- **Årsag til skjult indhold på iPhone:** på iOS 26 tegner Expo Routers native Stack en gennemsigtig "Liquid Glass"-header,
  når ingen baggrund er sat, og skærmens indhold starter under den. Fanernes JavaScript-header er uigennemsigtig, derfor
  virkede Fremskridt. Løsning uden hardcodede afstande: fælles `headerOptions` med baggrundsfarve til både Tabs og Stack
  (ens header overalt) og `contentInsetAdjustmentBehavior="automatic"` på alle scroll-lister, så iOS selv lægger plads til
  header og safe area (`src/constants/layout.ts`).
- **Ikoner:** `expo-symbols`, som allerede var installeret: SF Symbols på iPhone, Material Symbols på Android og web.
- **Log ud** ligger på Fremskridt i stedet for i headeren. Tandhjulet øverst til højre er Expo Gos udviklerværktøj og
  findes ikke i appen eller i et rigtigt build.

## ADR-038 – Isoleret demomiljø til Full-stack-eksamen
**Status:** Besluttet 2026-12-10 af udvikleren (forberedt i repoet; udrulning kræver godkendelse).
**Kontekst:** Eksamen kræver, at web og mobil er deployet, og at README har demologins. Produktionen kører den
afleverede Databaser 2-version og må ikke ændres af Full-stack-arbejdet.
**Beslutning:** Et separat Compose-projekt (`campus-demo`) på samme server med egen PostgreSQL, egne databaselogins,
egen JWT-hemmelighed og images med `demo-*`-tags fra et workflow uden deploy-job. Produktionens Caddy får demosites via en
overstyringsfil, så produktionens Caddyfile og compose-fil er uændrede. Mobilappens web-build serveres på samme adresse som
demo-API'et (ingen CORS); APK'en kalder samme adresse. Kun PostgreSQL: MongoDB og Neo4j er Databaser 2-delen.
**Alternativer:** ny server (koster penge); demoen i produktionens database (blander data og logins); Expo Hosting (ny
tjeneste og konto; web-buildet skal alligevel bruge vores API).
**Konsekvens:** Én Postgres, ét API, én Next.js og en lille Caddy mere på serveren; hukommelsen måles før og efter.
Demoen stoppes efter eksamen med `06-demo.sh down`.

## ADR-039 – Kørelærerens værktøjer: booking for elever, gentagelse, redigering og elevprofiler
**Status:** Besluttet 2026-12-16 af udvikleren (efter manuel test af demoen).
**Kontekst:** Kørelærere skal kunne booke direkte til en elev, gentage og redigere tider, finde elever og se deres
forløb, på web og mobil, uden at reglerne mod dobbeltbooking og overlap svækkes.
**Beslutning:**
- Personalets booking går gennem den samme bookingmotor som elevens (`BookingsService.bookInTransaction`): samme låse
  (elev → lektion), kapacitet, ingen dobbeltbooking og intet overlap for eleven. Elevens egne selvbetjeningsgrænser
  (start 08–17, højst N kommende køretimer) gælder ikke for personalet. En kørelærer kan kun booke sine egne tider.
- `POST /lessons` med `studentId` opretter tid og booking i én transaktion (alt eller intet); EXCLUDE-constrainten
  afviser fortsat overlap. *Ændret 16.12 om aftenen:* ugentlig gentagelse (`repeatWeeks`) blev fjernet igen efter
  udviklerens test; kørelæreren opretter tider enkeltvis, som i PRODUCT_REQUIREMENTS.
- `PATCH /lessons/:id` kun for fremtidige tider uden aktive bookinger (en booket elev skal ikke få flyttet sin tid
  uden at blive spurgt).
- Elevsøgning og elevprofil (`GET /students`, `/students/:id/profile`) for kørelærere og administratorer. Alle
  kørelærere kan se alle elever, fordi skolen er lille og eleverne kører med flere lærere; elever har ingen adgang.
- Mobilappen får et medarbejderlogin; `Tabs.Protected` giver hver rolle sine egne skærme. Mobilappen fik senere de
  samme kørelærerfunktioner som webportalen (samme endpoints).
- Succes vises i en tydelig dialog først efter API'ets svar.
**Alternativer:** et separat "book for elev"-endpoint (mere kode, samme regler to steder); at oprette tid og booking
i to kald (en fejlet booking ville efterlade en ledig tid, og appens login har ikke DELETE); profiler kun for
kørelærerens egne elever (skjuler forløbet hos andre lærere).
**Konsekvens:** Én bookingmotor at forklare og teste; nye e2e-tests i `staff-tools.e2e-spec.ts`.
