# Campus Booking

Booking- og undervisningssystem til en køreskole (Campus Køreskole, Køge): elever booker køretimer og teorihold,
kørelærere styrer deres kalender og evaluerer elever, administrationen har overblik. Ét REST API i NestJS med
PostgreSQL som primær database, en webportal i Next.js og samme funktionalitet implementeret i MongoDB og Neo4j til
sammenligning.

Alle data i projektet er syntetiske. Der findes ingen rigtige elever i databasen.

## Eksamen

| | |
| --- | --- |
| Studerende | Azwar Zarar ([Azwar123456789](https://github.com/Azwar123456789)), individuelt projekt |
| Databaser 2 (KEA 9941202) | Synopsis 10.12.2026, mundtlig eksamen 12.12.2026. Kravmatrix: [`docs/REQUIREMENTS.md`](docs/REQUIREMENTS.md) |
| Full-stack Applikationsudvikling med AI | Aflevering 18.12.2026 |
| Verificeret eksamensversion | Tag `exam-verified-2026-12-07`; synopsens version får tagget `synopsis-2026-12-10` |
| AI-medvirken | Dokumenteret i [`docs/AI_COLLABORATION.md`](docs/AI_COLLABORATION.md); commits med AI-bidrag har en `Co-Authored-By`-linje |

**Til censor – hvor finder jeg hvad (Databaser 2):**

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

## Live

| Del | Adresse |
| --- | --- |
| Bookingportal (elev, kørelærer, administration) | https://booking.campuskoreskole.dk |
| API | https://api.booking.campuskoreskole.dk/api/health |

Driften kører på en Hetzner-server i Helsinki (Docker Compose, Caddy med Let's Encrypt). AI-funktionen er slået fra i
produktion. Demo-logins (fiktive brugere) udleveres ved eksamen og står ikke i repoet.

## Teknologi

NestJS 11 · TypeORM-migrations · PostgreSQL 18 · MongoDB 7 · Neo4j 5 · Next.js 16 · Expo (mobilapp, næste fase) · Docker Compose · Caddy ·
GitHub Actions og GHCR · Hetzner.

## Lokal udvikling

Kræver Node 24, npm 11 og Docker (OrbStack).

```bash
git clone https://github.com/Azwar123456789/campus-booking.git
cd campus-booking
cp .env.example .env            # sæt egne lokale passwords
npm install
npm run db:up                   # PostgreSQL 18
npm run db:migrate && npm run db:seed
npm run check                   # format, lint, typecheck, unit- og e2e-tests (som CI)
npm run start:dev -w @campus-booking/api          # http://localhost:3000/api/health
npm run dev -w @campus-booking/web -- -p 3001     # http://localhost:3001
```

Hele databaseverifikationen (roller, migrationer, seed, tests, MongoDB/Neo4j, migrator, performance, backup og
gendannelse, image, audit) køres med `bash scripts/verify-db-exam.sh`. Produktionen verificeres med
`bash scripts/verify-production.sh`.

## API

Alle routes ligger under `/api`, svarer med JSON og kræver `Authorization: Bearer <token>`, undtagen login og health.
Lister er altid paginerede (`page`, `limit` ≤ 100, `hasMore`).

| Metode | Route | Roller |
| --- | --- | --- |
| GET | `/health` | offentlig |
| POST | `/auth/login` (`portal: student \| staff`) | offentlig |
| GET | `/auth/me` | alle |
| GET | `/lessons?from&to&type&status&instructorId&transmission&onlyAvailable&page&limit` | alle (elever ser kun bookbare) |
| GET | `/lessons/calendar?from&to&instructorId` | instructor (egen), admin |
| POST | `/lessons` | instructor, admin |
| GET | `/lessons/:id/participants` | lektionens lærer, admin |
| POST | `/lessons/:id/completion` · `/lessons/:id/cancellation` | lektionens lærer, admin |
| PUT | `/lessons/:id/bookings/:bookingId/note` | lektionens lærer, admin |
| GET | `/bookings` | student (egne) |
| POST | `/lessons/:lessonId/bookings` · `/bookings/:id/cancellation` | student |
| GET | `/students/:id/progress` · `/students/:id/evaluations` | eleven selv, instructor, admin |
| PUT | `/bookings/:id/evaluation` | lektionens lærer, admin |
| GET · POST · PATCH | `/evaluation-areas` | GET: alle · POST/PATCH: admin |
| GET | `/instructors` | alle |
| GET | `/admin/overview` · `/admin/students?search&status&page&limit` | admin |
| POST · GET | `/students/:id/ai-summaries` | POST: instructor, admin · GET: eleven selv, instructor, admin |
| GET · POST | `/mongo/…` og `/neo4j/…`: `lessons`, `lessons/:id/bookings`, `bookings`, `bookings/:id/cancellation`, `students/:id/progress` | som Postgres-routes |

## Videre arbejde

Produktvisionen og de prioriterede næste skridt (P1/P2) står i [`docs/PRODUCT_REQUIREMENTS.md`](docs/PRODUCT_REQUIREMENTS.md).
Konventioner, arbejdsgang og kommandoer: [`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md). Opsætning af AI-assistenter:
[`CLAUDE.md`](CLAUDE.md) og [`AGENTS.md`](AGENTS.md).
