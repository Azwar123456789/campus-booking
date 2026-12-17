# DATABASER2_SEPARATION – forslag: Databaser 2-delene adskilt fra den aktive app

**Status:** forslag 2026-12-17, **ikke udført**. Intet er flyttet eller fjernet. Kræver udviklerens godkendelse.

Full-stack AI og Development Environments bruger kun PostgreSQL. MongoDB, Neo4j og migratoren blev bygget til Databaser 2
(afsluttet med karakteren 10, `main` + tagget `synopsis-2026-12-10`) og ligger stadig i samme kodebase. Dette dokument
viser, hvor de hænger sammen med resten, og foreslår en trinvis adskillelse.

## Hvad der er aktivt, og hvad der er Databaser 2

| Teknologi | Bruges af den aktive app (web, mobil, demo) | Kun Databaser 2 |
| --- | --- | --- |
| PostgreSQL 18 + TypeORM | Ja: al data | – |
| NestJS, Next.js, Expo, `@campus-booking/shared` | Ja | – |
| Docker Compose, Caddy, GHCR, GitHub Actions, Hetzner | Ja | – |
| MongoDB 7 (`mongodb`-driveren) | Nej | `/api/mongo/*`, migratoren, `nosql.nosql-spec.ts` |
| Neo4j 5 (`neo4j-driver`) | Nej | `/api/neo4j/*`, migratoren, `nosql.nosql-spec.ts` |
| Migrator (`apps/api/src/migrator`) | Nej | `npm run nosql:migrate` |
| `docs/sql/demo`, `docs/sql/perf`, `docs/perf`, `perf-analysis.sh` | Nej | DataGrip-demoer og indexanalyse |

## Sådan hænger delene sammen i dag

| Sted | Kobling | Virkning |
| --- | --- | --- |
| `apps/api/src/app.module.ts` | Importerer `NosqlModule` | API'et har altid `/api/mongo/*` og `/api/neo4j/*`. Uden `MONGODB_URI`/`NEO4J_URI` svarer de 503 (sådan kører demoen) |
| `apps/api/package.json` | `mongodb`, `neo4j-driver`, scripts `migrate:nosql`, `test:nosql` | Pakkerne er med i API-imaget, også i demoen |
| `infra/docker-compose.yml` og `docker-compose.prod.yml` | `mongo` og `neo4j` bag `--profile nosql` | Starter kun, når profilen vælges; produktionen kører med profilen, demoen uden |
| `infra/mongo/init-replica-and-users.js` | Mongo-brugere og replica set | Kun med profilen |
| `apps/api/test/nosql.nosql-spec.ts`, `jest-nosql.json` | Egen testkonfiguration | Køres ikke af `npm run check` eller CI, kun af `verify-db-exam.sh` |
| `scripts/verify-db-exam.sh` | Starter NoSQL, migrerer, tester | Databaser 2-verifikationen |
| `ALTERNATIVES.md`, `CURRICULUM.md`, `EXAM_GUIDE.md`, `PERFORMANCE.md` | Henviser til filstier | Links brydes, hvis filerne flyttes |

**Konklusion:** delene er allerede løst koblet. Web, mobil, demo, CI og `npm run check` virker uden MongoDB og Neo4j.
Det, der mangler, er først og fremmest synlighed: man kan ikke se det, når man åbner projektet.

## Muligheder

| # | Forslag | Ændring | Fordele | Ulemper og risiko | Anbefaling |
| --- | --- | --- | --- | --- | --- |
| A | **Synlig adskillelse i dokumentationen** | README-tabel "Aktiv app vs. Databaser 2"; en linje øverst i `src/nosql`, `src/migrator` og Databaser 2-docs; `docs/databaser2/`-indgang | Ingen kode, ingen risiko; løser navigationsproblemet | Koden ligger stadig samme sted | **Ja, nu** |
| B | **NoSQL-modulet kun når det er konfigureret** | `app.module.ts` importerer `NosqlModule` kun, hvis `MONGODB_URI` eller `NEO4J_URI` er sat | Demoen og lokal udvikling viser ikke længere døde 503-routes; tydeligt i koden | Lille kodeændring i bootstrap; skal testes mod produktionens profil; README-endpoints skal opdateres | Efter 18.12, valgfrit |
| C | **Flyt til `apps/api/src/databaser2/`** (`nosql` og `migrator`) | Ren flytning + imports + docs-stier | Én mappe at pege på | Mange ændrede stier; Databaser 2-dokumenternes links skal rettes; ingen funktionel gevinst | Nej |
| D | **Fjern NoSQL fra `feat/fullstack-ai`** (bevares på `main` og tagget) | Slet `src/nosql`, `src/migrator`, test, pakker, Compose-services | Mindst mulig kodebase for Full-stack og DE | Produktionen kører `main` og påvirkes ikke, men Full-stack-branchen kan ikke længere vise de tre databaser; DE-rapporten mister et eksempel på Compose-profiler; let at fortryde via Git, men stor diff før eksamen | Ikke før 5.1 |

## Afhængigheder at kende ved B eller D

- Produktionen bygger fra `main` (`deploy.yml` på `v*`-tags), ikke fra `feat/fullstack-ai`. Ændringer på branchen rører den
  ikke, før der merges, og der merges ikke til `main` (projektregel).
- `verify-db-exam.sh` forudsætter NoSQL-delene. Ved D skal scriptet køres fra `main` eller tagget.
- `migration:check` og PostgreSQL-skemaet påvirkes ikke af nogen af forslagene.
- Databaser 2-tagget `synopsis-2026-12-10` og `main` ændres aldrig; alt kan genskabes derfra.

## Anbefalet rækkefølge

1. **Nu (før 18.12):** A. Kun dokumentation.
2. **Efter afleveringen, hvis ønsket:** B, med `npm run check`, e2e og `test:nosql` lokalt og en tjekliste for produktionen.
3. **Efter 5.1:** tag stilling til D sammen med resten af den kommercielle videreudvikling.
