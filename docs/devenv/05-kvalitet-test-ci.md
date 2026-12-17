# 05 – Kvalitetssikring, teststrategi, CI/CD og deployment

## Teststrategien (ADR-019, ADR-020)

Hovedvægten ligger på **integrationstests mod en rigtig PostgreSQL**, fordi de vigtigste regler (ingen dobbeltbooking,
overlap, rettigheder) håndhæves af transaktioner og constraints i databasen. En mock af databasen ville ikke kunne bevise
dem. Rene regler, der bruges af både web og mobil, er unit-testet i den delte pakke.

| Niveau | Værktøj | Hvad | Antal (talt 17.12) | Kører i |
| --- | --- | --- | --- | --- |
| Statisk | Prettier, ESLint (pr. app), TypeScript `strict` (`tsc --noEmit`) | Format, fejlmønstre, typer | 4 workspaces | `npm run check`, CI |
| Unit | `node --test` | `shared`: lektionsenheder, afbestillingsfrist, bookingtid, gear, datoformat, bookinggruppering, fremskridtstekst | 14 | `npm run check`, CI |
| Unit | `node --test` | `web`: ugeberegning og ugenumre | 8 | `npm run check`, CI |
| Unit | Jest | `api`: health, AI-prompt (dataminimering), migratorens transform | 6 i 3 filer | `npm run check`, CI |
| Integration (e2e) | Jest + Supertest mod PostgreSQL 18 | Auth, booking og samtidighed, constraints, lektioner, evalueringer, kørelærerværktøjer, AI, databaserettigheder | 91 testtilfælde i 9 filer; seneste fulde kørsel 103/103 inkl. parametriserede (16.12) | `npm run check`, CI |
| NoSQL | Jest mod MongoDB og Neo4j | Samme bookingregler i de to andre databaser | 6 | `verify-db-exam.sh` (Databaser 2) |
| Skema | TypeORM `migration:check` | Entities = migrations | 1 | CI |
| Build | `next build`, `expo export`, Docker build | Produktionsbuilds | 3 | CI (`next build`), Demo images, lokalt |
| Røgtest | `verify-production.sh`, `06-demo.sh check/verify` | Kørende miljøer udefra og indefra | 30/30 (8.12), demo V7 OK (16.12) | Manuelt efter udrulning |
| Manuel | iPhone, Expo Go, desktop | UI, navigation, login | Dokumenteret 9.12 og 16.12 | Udvikleren |
| API-klient | Bruno (`bruno/`, 10 requests med assertions) | Elevens flow | Ikke kørt | – |

**Samtidighed testes direkte:** fx otte elever, der samtidig booker et teorihold med tre pladser
(`never overbooks: 8 students race for a theory class with 3 seats`) og et dobbeltklik (`stops a double click from
creating two bookings`), med `Promise.all` over parallelle requests.

**Kendte huller:** ingen automatiske UI-tests (web eller mobil), ingen testdækningsmåling i CI, `npm audit` kører ikke i
CI, og Bruno-samlingen er ikke kørt.

## CI (`.github/workflows/ci.yml`)

Kører på hver pull request og hvert push til `main`, med en PostgreSQL 18-service:

```mermaid
flowchart LR
  a[npm ci] --> b[format:check] --> c[lint] --> d[typecheck] --> e[unit-tests]
  e --> f[db:roles] --> g[e2e mod PostgreSQL] --> h[migration:check] --> i[next build]
```

Et trin, der fejler, stopper kørslen. `concurrency` afbryder ældre kørsler på samme branch.

## CD: to udrulningsveje

| | Produktion (Databaser 2-versionen) | Demo (Full-stack-versionen) |
| --- | --- | --- |
| Udløser | Git-tag `v*` på `main` | Git-tag `demo-*` (bygning) + `scripts/demo-deploy.sh` fra udviklerens Mac (udrulning) |
| Bygning | `deploy.yml`: api- og web-image til `linux/amd64`, push til GHCR med commit-SHA og `latest` | `demo-images.yml`: api, web og app-image med tagget som navn, aldrig `latest` |
| Udrulning | SSH fra GitHub Actions med en separat deploy-nøgle; serveren logger ind på GHCR med jobbets kortlivede token | SSH fra Mac'en; GHCR-token indtastes af udvikleren og logges ud igen |
| Rækkefølge | backup (`pg_dump`) → pull → databaselogins → migrationer → start → health-check | `set-tag` → compose-fil → `preflight` → `up` → `check` → `verify` |
| Rollback | Tidligere SHA i `API_TAG` + `deploy-on-server.sh` | `DEMO_TAG=<tidligere tag> bash scripts/demo-deploy.sh` (brugt 16.12) |
| Godkendelse | GitHub environment `production`; udviklerens udtrykkelige godkendelse | Udviklerens godkendelse før hver udrulning |

## Konkrete fund fra kvalitetssikringen (dokumenterede eksempler)

| Dato | Fundet af | Fejl | Rettelse |
| --- | --- | --- | --- |
| 26.11 | Kørsel af det byggede API | `.env` blev indlæst for sent i `dist/`; testene fangede det ikke | Rettet; lært: test det byggede artefakt |
| 7.12 | Gennemgang af produktionsloggen | Serverkontrollen stoppede tidligt (stdin), men meldte OK | Kontrollen kræver nu slutmarkøren `SERVER CHECK COMPLETE` |
| 16.12 | Udviklerens lokale ESLint | Unødvendig type-assertion i en e2e-test | `9be5bb4` |
| 16.12 | Udviklerens lokale e2e | Kørelærer uden `studentId` fik 400 i stedet for den aftalte 403 | `9f44e3d`, kontrakten fra `auth.e2e-spec` bevaret |
| 16.12 | GitHub CI (`next build`) | `usePathname()` uden `<Suspense>` med `cacheComponents`; `npm run check` fangede det ikke | `dd11690`; `next build` køres nu lokalt før push |
| 16.12 | GitHub CI #40, Demo images | Docker Hub afviste anonyme pulls (login-fejl og 429) | AWS-spejlet af de officielle images (`4e203c9`, `80f0450`) |
| 16.12 | Udrulning | SSH-afbrydelse fik scriptet til at forsøge `init` | `e54344f`: SSH-fejl stopper udrulningen |
| 16.12 | Udviklerens iPhone | Bundmenuens tekst skjult af Safaris værktøjslinje; første rettelse gjorde det værre | Rollback V6 → V5, rettelse i V7 (`5776bf7`) |
| 17.12 | Audit | `SECURITY.md` påstod, at CI kører `npm audit` | Dokumentationen rettet |
