# DEVELOPMENT – teknisk udviklingsguide

Fælles principper, konventioner og kommandoer for alle, der arbejder i projektet, mennesker og AI-værktøjer.
Beslutninger og deres begrundelser står i [`DECISIONS.md`](DECISIONS.md); produktets næste skridt i
[`PRODUCT_REQUIREMENTS.md`](PRODUCT_REQUIREMENTS.md).

## Projektet kort

- **Domæne:** booking og undervisning i en køreskole. Roller: `admin`, `instructor`, `student`.
- **Monorepo (npm workspaces):** `apps/api` (NestJS 11), `apps/web` (Next.js 16), `apps/mobile` (Expo),
  `packages/shared` (fælles typer og rene regler), `infra/` (Compose, Caddy, server-scripts), `scripts/`, `docs/`.
- **Data:** PostgreSQL 18 er den primære database. MongoDB 7 og Neo4j 5 findes til sammenligning (Databaser 2) og fyldes
  af migratoren.
- **Drift:** Docker Compose på Hetzner bag Caddy (HTTPS). Images bygges i GitHub Actions og hentes fra GHCR.

## Kilder til sandhed

| Fil | Indhold |
| --- | --- |
| `PROJECT_STATUS.md` | Nuværende status, verifikationsresultater, åbne punkter |
| `docs/DECISIONS.md` | Alle arkitekturbeslutninger (ADR) med alternativer. En beslutning ændres kun med en ny ADR |
| `docs/REQUIREMENTS.md` | Kravmatrix med evidens |
| `docs/PRODUCT_REQUIREMENTS.md` | Produktvision, P0/P1/P2 |
| `docs/AI_COLLABORATION.md` | Hvordan AI bruges, og log over større AI-opgaver |

## Arbejdsgang

1. Én opgave pr. branch: `feat/…`, `fix/…`, `docs/…`, `chore/…`. Full-stack-arbejdet sker på branchen `feat/fullstack-ai` og
   feature branches fra den; den færdige Databaser 2-version på `main` røres ikke.
2. Små commits med korte Conventional Commits på engelsk, fx `feat(bookings): prevent double booking`. Ingen
   AI-attributionslinjer i commits; AI-assistancen dokumenteres i `AI_COLLABORATION.md`.
3. Før en PR: `npm run check` grøn lokalt. Databaseændringer: også `bash scripts/verify-db-exam.sh`.
4. PR-beskrivelse: hvad, hvorfor, hvordan testet, hvad der skal reviewes.
5. Udvikleren reviewer og merger. Intet går direkte på `main`.
6. Påstå aldrig, at noget er testet eller deployet, uden at det er verificeret. Skriv præcist, hvad der er kørt.

## Regler

- **Git-historik, commits og tags ændres aldrig.** Ingen force push.
- **Produktionen** (Hetzner: deploy, `.env`, cron, databaser) ændres kun med udviklerens udtrykkelige godkendelse.
- **Spørg først** ved arkitekturændringer, sikkerhedsbeslutninger, betalte tjenester, destruktive handlinger (sletning,
  force-push, `DROP`, nulstilling af en database) og alt på produktionsserveren.
- **Ingen produktionshemmeligheder i Git.** Kun `.env.example` med pladsholdere. Produktionens passwords, nøgler og tokens
  skrives aldrig i dokumentation, logs eller chat. Eneste undtagelse er demomiljøets særskilte demo-password i README,
  som Full-stack-eksamen kræver (F13, begrundet i `SECURITY.md`).
- **Ingen rigtige persondata.** Kun fiktive demodata fra seed-scriptet (`…@example.com`).
- **Skemaændringer** altid som en ny migration, aldrig `synchronize`. `migration:check` skal være grøn.
- **Constraints, transaktioner og sikkerhedsregler** må ikke svækkes for at få en test grøn; find årsagen.
- **Ingen nye biblioteker eller abstraktioner** uden en begrundelse i `DECISIONS.md`.
- Påvirk ikke andre projekter på udviklerens Mac: ingen globale versionsskift; brug `.nvmrc`, `npx` og lokale pakker.

## Kodekonventioner

- Kode, identifiers og commits på engelsk; dokumentation på dansk.
- Filer og mapper `kebab-case`, klasser `PascalCase`, variabler og funktioner `camelCase`.
- Database: tabeller i `snake_case` flertal, kolonner i `snake_case`, constraints navngivet `PK_`, `FK_`, `UQ_`, `CHK_`,
  `EXCL_`, `IDX_`, `TRG_`.
- REST: ressourcer i flertal (`/api/lessons/:id/bookings`), korrekte statuskoder, fejl med maskinlæsbar `error`-kode.
- NestJS: controllers uden forretningslogik; services uden HTTP-kendskab; én DTO pr. input med validering.
- Lister er altid paginerede (`page`, `limit` ≤ 100, `hasMore`).
- TypeScript `strict`; ingen `any` uden en kommentar med begrundelse.
- Tider gemmes i UTC og vises i `Europe/Copenhagen`.

## Kommandoer (fra roden, Node 24)

| Kommando | Formål |
| --- | --- |
| `npm install` | Installerer alle workspaces (én `package-lock.json`) |
| `npm run check` | Samme som CI: format, lint, typecheck, unit- og e2e-tests |
| `npm run db:up` · `db:stop` · `db:psql` | Lokal PostgreSQL 18 (OrbStack) |
| `npm run db:migrate` · `db:seed` | Migrationer · fiktive demodata (`SEED_RESET=true` kun lokalt) |
| `npm run migration:check -w @campus-booking/api` | Fejler, hvis entities og migrations er uenige |
| `npm run nosql:up` · `nosql:migrate` | MongoDB og Neo4j lokalt · migrator med validering |
| `npm run start:dev -w @campus-booking/api` | API på http://localhost:3000 |
| `npm run dev -w @campus-booking/web -- -p 3001` | Portal på http://localhost:3001 |
| `bash scripts/verify-db-exam.sh` | Hele databaseverifikationen (16 trin, log i `.verify/`) |
| `bash scripts/verify-production.sh` | Produktionsverifikation fra Mac'en (læsende, bortset fra én booking der aflyses igen) |

Mobil: pakker tilføjes med `npx expo install <pakke>` i `apps/mobile`.

## AI-værktøjer

AI bruges som beskrevet i [`AI_COLLABORATION.md`](AI_COLLABORATION.md): udvikleren beslutter, reviewer og verificerer;
større AI-opgaver logges. Værktøjsspecifik opsætning står i `CLAUDE.md` og `AGENTS.md` i roden.
