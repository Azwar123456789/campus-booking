# CLAUDE.md – instruktioner til AI-agenter i campus-booking

Denne fil læses automatisk af Claude Code. Den beskriver, hvordan en AI-agent arbejder i projektet.
Andre agenter (Codex, Cursor m.fl.) peges hertil fra `AGENTS.md`.

## Start af hver session (obligatorisk)

1. Læs `PROJECT_STATUS.md` (hvor er vi, hvad er næste opgave).
2. Læs `docs/DECISIONS.md` (hvad er besluttet og hvorfor). Ændr aldrig en beslutning uden en ny ADR.
3. Læs den del af `docs/PLAN.md`, der gælder dagens opgave, og de relevante krav i `docs/REQUIREMENTS.md`.
4. Kør `git status` og `git log --oneline -15`. Ucommittede ændringer i `docs/` eller `*.md` kan komme fra
   Claude-appen (se ADR-011): gennemgå dem, nævn dem for udvikleren, og commit dem som `docs: …`.
5. Opsummer status i 3-5 linjer for udvikleren, og foreslå næste konkrete opgave.

## Kilder til sandhed (ADR-011)

| Fil | Indhold |
| --- | --- |
| `PROJECT_STATUS.md` | Hvor vi er, næste opgave, åbne punkter |
| `docs/PLAN.md` | Eksamenskrav i korte træk, MVP, arkitektur, database, deployment, 10-dages plan, risici |
| `docs/DECISIONS.md` | Alle beslutninger (ADR) med begrundelse og alternativer |
| `docs/REQUIREMENTS.md` | Requirements matrix koblet til eksamensbeskrivelsen |
| `docs/AI_COLLABORATION.md` | AI-processen og log |

Udvikleren planlægger også i Claude-appen. En beslutning gælder først, når den står i disse filer.
Er noget uklart eller modstridende, så spørg i stedet for at gætte.

## Projektet kort

- **Hvad:** Booking- og administrationssystem til en køreskole. Eksamensprojekt (individuelt), mål: 12.
- **Bedømmelse:** forståelse, struktur og kodedesign – ikke produktet. Udvikleren skal kunne forklare og ændre al kode.
- **Roller:** `admin`, `instructor` (web), `student` (mobil).
- **Stack:** NestJS 11 (API) · PostgreSQL + TypeORM · Next.js 16 (web) · Expo/React Native (mobil) ·
  Docker Compose · Nginx · Hetzner · GitHub Actions · GHCR.
- **Auth:** `@nestjs/jwt`, `@nestjs/passport`, `passport-jwt`, `bcrypt`. RBAC håndhæves i backend.
- **Arkitektur:** modulær monolit i monorepo (npm workspaces). Se `docs/DECISIONS.md`.

## Mappestruktur (mål)

```
apps/api      NestJS – moduler: auth, users, lessons, bookings, progress, health
apps/web      Next.js – admin + instructor
apps/mobile   Expo – elev-app (Expo Router, tabs)
packages/shared  delte typer (Role-enum, API-typer)
infra/        docker-compose, nginx, scripts
docs/         ARCHITECTURE, DATABASE, API, DEPLOYMENT, SECURITY, TESTING, DECISIONS, AI_COLLABORATION ...
```

## Arbejdsgang (skal følges)

1. Én opgave = ét GitHub-issue = én feature branch (`feat/…`, `fix/…`, `docs/…`, `chore/…`).
2. Små commits med Conventional Commits på engelsk: `feat(bookings): prevent double booking`.
3. Før en PR: `lint`, `typecheck` og `test` skal være grønne lokalt.
4. PR-beskrivelse: hvad, hvorfor, hvordan testet, hvad udvikleren skal reviewe.
5. Udvikleren reviewer og merger. Merge aldrig selv til `main` uden udviklerens ok.
6. Log større AI-opgaver i `docs/AI_COLLABORATION.md` (opgave, hvad AI lavede, hvad der blev rettet ved review).

## Læringskrav – efter hver større implementering

Forklar kort: **hvad** vi byggede, **hvorfor** sådan, **hvordan** koden virker (peg på filer/linjer),
**alternativer**, **hvordan** det er testet, og **2-4 eksamensspørgsmål** med stikord til gode svar.
Vær kritisk over for egen kode, og påstå aldrig, at noget er testet eller deployet, uden at det er verificeret.

## Regler

- **Spørg først** ved: arkitekturændringer, sikkerhedsbeslutninger, betalingspligtige ressourcer,
  destruktive handlinger (sletning, force-push, `DROP`, reset af database), ændringer i produktion,
  installation af værktøjer globalt på udviklerens Mac.
- **Aldrig** commit af secrets (`.env`, nøgler, tokens). Kun `.env.example` med dummy-værdier.
- **Aldrig** rigtige elevdata. Kun fiktive demo-data fra seed-scriptet.
- Påvirk ikke udviklerens andre projekter: ingen globale versionsskift; brug `.nvmrc`, `npx` og lokale dependencies.
- Undgå overengineering: ingen nye libraries eller abstraktioner uden en begrundelse i `docs/DECISIONS.md`.
- Kode, identifiers og commits på engelsk. Dokumentation på dansk.
- Tider gemmes i UTC og vises i `Europe/Copenhagen`.

## Kodekonventioner

- Filer og mapper: `kebab-case`. Klasser: `PascalCase`. Variabler og funktioner: `camelCase`.
- Database: tabeller i `snake_case` flertal (`bookings`), kolonner i `snake_case`.
- REST: ressourcer i flertal (`/api/lessons/:id/bookings`), korrekte statuskoder.
- NestJS: controllers uden forretningslogik; services uden HTTP-kendskab; én DTO pr. input.
- TypeScript `strict`. Ingen `any` uden kommentar med begrundelse.

## Afslutning af hver session (obligatorisk)

Opdater `PROJECT_STATUS.md` med: implementeret, filer oprettet/ændret, beslutninger, tests kørt,
fejl/mangler, hvad udvikleren har lært, hvad der skal kunne forklares til eksamen, og næste opgave.
Nye beslutninger → `docs/DECISIONS.md`. Commit dokumentationen.

## Kommandoer

Køres fra roden. Node 24 (`.nvmrc`).

| Kommando | Formål |
| --- | --- |
| `npm install` | Installerer alle workspaces (én `package-lock.json` i roden) |
| `npm run dev:api` / `dev:web` / `dev:mobile` | Starter API (NestJS watch), web (Next.js) og mobil (Expo) |
| `npm run check` | Det samme som CI: format:check, lint, typecheck, test, test:e2e |
| `npm run format` | Formaterer al kode med Prettier |
| `npm run lint` · `typecheck` · `test` · `test:e2e` | Enkelte kvalitetstjek |
| `npm run build:shared` | Bygger `@campus-booking/shared` (sker automatisk før lint/typecheck/test) |
| `npm run db:up` · `db:stop` · `db:psql` | Lokal Postgres 18 i OrbStack (`DOCKER_CONTEXT=orbstack` er sat i scriptet) |
| `npm run db:migrate` · `db:seed` | Kør migrations · indsæt fiktive demodata (se `docs/DATABASE.md`) |
| `npm run migration:check -w @campus-booking/api` | Fejler, hvis entities og migrations er uenige |

Skemaændringer: altid en ny migration, aldrig `synchronize`. Kør `npm run test:e2e`, før migrationen pushes.

Mobil: tilføj pakker med `npx expo install <pakke>` (i `apps/mobile`), så versionerne passer til Expo SDK.
