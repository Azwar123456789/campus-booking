# campus-booking

Booking- og administrationssystem til en køreskole: webapp til administration og kørelærere,
mobilapp til elever og et fælles REST API.

> Projektet er under udvikling. Sektioner markeret _(udfyldes)_ færdiggøres løbende.

## For eksaminator og censor

| Navn | GitHub |
| --- | --- |
| Azwar Zarar | [Azwar123456789](https://github.com/Azwar123456789) |

Eksamensprojekt i valgfaget *Full-stack Applikationsudvikling med AI og Moderne Frontends*. Individuelt projekt.

## For brugere

**Formål:** Elever kan se og booke ledige køretimer og teorihold. Kørelærere opretter tider og registrerer
gennemførte lektioner. Administratorer styrer elever og lærere.

**Live:** _(udfyldes)_

| Del | Adresse |
| --- | --- |
| Webapp (admin + kørelærer) | _(https://booking.…)_ |
| Elev-app i browseren | _(https://app.booking.…)_ |
| API-dokumentation (Swagger) | _(https://api.booking.…/api/docs)_ |
| Android APK | _(link)_ |

**Demo-brugere** (kun fiktive data): lokalt se [`docs/DATABASE.md`](docs/DATABASE.md). Live-adgang udfyldes, når systemet er deployet.

| Rolle | E-mail | Password |
| --- | --- | --- |
| admin | | |
| instructor | | |
| student | | |

## For udviklere

- Lokal installation (kræver Node 24 og npm 11):
  ```bash
  git clone https://github.com/Azwar123456789/campus-booking.git
  cd campus-booking
  cp .env.example .env   # ret passwords
  npm install
  npm run db:up          # PostgreSQL 18 i Docker (OrbStack)
  npm run db:migrate && npm run db:seed
  npm run check          # samme kvalitetstjek som CI
  npm run dev:api        # http://localhost:3000/api/health
  ```
  Database, demo-brugere og DataGrip: [`docs/DATABASE.md`](docs/DATABASE.md).
- Arkitektur og teknologivalg: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) (C4) og [`docs/DECISIONS.md`](docs/DECISIONS.md)
- Naming conventions og mappestruktur: se [`CLAUDE.md`](CLAUDE.md)
- Endpoints (alle under `/api`, JSON, `Authorization: Bearer <token>` undtagen login og health):

  | Metode | Route | Roller |
  | --- | --- | --- |
  | GET | `/health` | alle (offentlig) |
  | POST | `/auth/login` | alle (offentlig) |
  | GET | `/auth/me` | alle |
  | GET | `/lessons?from&to&type&status&instructorId&onlyAvailable&page&limit` | alle (elever ser kun bookbare) |
  | POST | `/lessons` | instructor, admin |
  | GET | `/lessons/:id/participants` | lektionens lærer, admin |
  | POST | `/lessons/:id/completion` · `/lessons/:id/cancellation` | lektionens lærer, admin |
  | PUT | `/lessons/:id/bookings/:bookingId/note` | lektionens lærer, admin |
  | GET | `/bookings` | student (egne) |
  | POST | `/lessons/:lessonId/bookings` · `/bookings/:id/cancellation` | student |
  | GET | `/students/:id/progress` | eleven selv, instructor, admin |
  | POST · GET | `/students/:id/ai-summaries` | POST: instructor, admin · GET: eleven selv, instructor, admin |
  | GET · POST | `/mongo/…` og `/neo4j/…`: `lessons`, `lessons/:id/bookings`, `bookings`, `bookings/:id/cancellation`, `students/:id/progress` | som ovenfor |

  Databaser 2: `docs/ALTERNATIVES.md`, `docs/PERFORMANCE.md`, `docs/CURRICULUM.md`, `docs/DEPLOYMENT.md`, `docs/sql/`.
- Brugere og roller: `admin`, `instructor`, `student` _(rettighedstabel udfyldes Dag 3)_

## For AI

Se [`AGENTS.md`](AGENTS.md) og [`CLAUDE.md`](CLAUDE.md) for opsætning af AI-agenter og arbejdsprocessen.
Samarbejdet er dokumenteret i [`docs/AI_COLLABORATION.md`](docs/AI_COLLABORATION.md).
