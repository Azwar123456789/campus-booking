
# Campus Booking

Campus Booking er et booking- og undervisningssystem udviklet med udgangspunkt i Campus Køreskole i Køge.

Elever kan booke køretimer og teorihold, kørelærere kan administrere deres kalender og evaluere elever, og administrationen har et samlet overblik over systemet.

Backenden er udviklet i NestJS med PostgreSQL som primær database. Frontenden er udviklet i Next.js. Bookingfunktionaliteten er også implementeret i MongoDB og Neo4j for at sammenligne de forskellige databaseteknologier.

Alle data i projektet er syntetiske. Databaserne indeholder ingen oplysninger om virkelige elever.

## Eksamen

| | |
| --- | --- |
| Studerende | Azwar Zarar |
| GitHub | [Azwar123456789](https://github.com/Azwar123456789) |
| Projekttype | Individuelt projekt |
| Databaser 2 | Aflevering 10.12.2026 |
| Fullstack Applikationsudvikling med AI | Aflevering 18.12.2026 |

## Dokumentation

| Emne | Dokumentation |
| --- | --- |
| Datamodel og transaktioner | [DATABASE.md](docs/DATABASE.md) |
| Tekniske beslutninger | [DECISIONS.md](docs/DECISIONS.md) |
| Performance og indexes | [PERFORMANCE.md](docs/PERFORMANCE.md) |
| MongoDB, Neo4j og migration | [ALTERNATIVES.md](docs/ALTERNATIVES.md) |
| Databasesikkerhed | [SECURITY.md](docs/SECURITY.md) |
| Undervisning og pensum | [CURRICULUM.md](docs/CURRICULUM.md) |
| Deployment og backup | [DEPLOYMENT.md](docs/DEPLOYMENT.md) |
| Projektkrav | [REQUIREMENTS.md](docs/REQUIREMENTS.md) |
| SQL-forespørgsler | [SQL-demoer](docs/sql/demo/) |
| Projektstatus og test | [PROJECT_STATUS.md](PROJECT_STATUS.md) |

## Live

| Del | Adresse |
| --- | --- |
| Bookingportal | https://booking.campuskoreskole.dk |
| API | https://api.booking.campuskoreskole.dk/api/health |

Systemet kører på en Hetzner-server med Docker Compose og Caddy.

AI-funktionen er deaktiveret i produktionsmiljøet.

Demokonti kan udleveres ved eksamen.

## Teknologier

### Backend og databaser

- NestJS
- TypeORM
- PostgreSQL 18
- MongoDB 7
- Neo4j 5

### Frontend

- Next.js
- Expo (mobilapp under udvikling)

### Deployment

- Docker Compose
- Caddy
- GitHub Actions
- GitHub Container Registry
- Hetzner

## Lokal installation

Projektet kræver Node.js 24, npm 11 og Docker.

Klon projektet:

```bash
git clone https://github.com/Azwar123456789/campus-booking.git
cd campus-booking
```

Opret en lokal env-fil og angiv egne adgangskoder:

```bash
cp .env.example .env
```

Installer dependencies:

```bash
npm install
```

Start PostgreSQL:

```bash
npm run db:up
```

Kør migrationer og indsæt testdata:

```bash
npm run db:migrate
npm run db:seed
```

Start backend:

```bash
npm run start:dev -w @campus-booking/api
```

Start frontend:

```bash
npm run dev -w @campus-booking/web -- -p 3001
```

Projektet kan nu tilgås lokalt:

- Frontend: http://localhost:3001
- API: http://localhost:3000/api/health

## Test

Kør projektets tests og kodekontroller:

```bash
npm run check
```

Databaseverifikation:

```bash
bash scripts/verify-db-exam.sh
```

Verifikation af produktionsmiljøet:

```bash
bash scripts/verify-production.sh
```

## API

Alle endpoints ligger under `/api` og returnerer JSON.

Der anvendes JWT til authentication. Login og health kræver ikke token.

Lister understøtter pagination med `page`, `limit` og `hasMore`.

| Metode | Endpoint | Adgang |
| --- | --- | --- |
| GET | `/health` | Offentlig |
| POST | `/auth/login` | Offentlig |
| GET | `/auth/me` | Alle brugere |
| GET | `/lessons` | Alle brugere |
| GET | `/lessons/calendar` | Kørelærer, admin |
| POST | `/lessons` | Kørelærer, admin |
| GET | `/lessons/:id/participants` | Lektionens kørelærer, admin |
| POST | `/lessons/:id/completion` | Lektionens kørelærer, admin |
| POST | `/lessons/:id/cancellation` | Lektionens kørelærer, admin |
| PUT | `/lessons/:id/bookings/:bookingId/note` | Lektionens kørelærer, admin |
| GET | `/bookings` | Elevens egne bookinger |
| POST | `/lessons/:lessonId/bookings` | Elev |
| POST | `/bookings/:id/cancellation` | Elev |
| GET | `/students/:id/progress` | Eleven selv, kørelærer, admin |
| GET | `/students/:id/evaluations` | Eleven selv, kørelærer, admin |
| PUT | `/bookings/:id/evaluation` | Lektionens kørelærer, admin |
| GET | `/evaluation-areas` | Alle brugere |
| POST, PATCH | `/evaluation-areas` | Admin |
| GET | `/instructors` | Alle brugere |
| GET | `/admin/overview` | Admin |
| GET | `/admin/students` | Admin |
| GET | `/students/:id/ai-summaries` | Eleven selv, kørelærer, admin |
| POST | `/students/:id/ai-summaries` | Kørelærer, admin |

MongoDB og Neo4j har separate endpoints under `/api/mongo` og `/api/neo4j` til bookingfunktionaliteten.

Se [ALTERNATIVES.md](docs/ALTERNATIVES.md) for yderligere dokumentation.

## Databaser

PostgreSQL anvendes som primær database.

MongoDB og Neo4j er implementeret som alternative løsninger til bookingfunktionaliteten.

Der er udviklet en migrator, som overfører bookingdata fra PostgreSQL til MongoDB og Neo4j.

Datamodeller, forespørgsler og migration er beskrevet i:

- [DATABASE.md](docs/DATABASE.md)
- [ALTERNATIVES.md](docs/ALTERNATIVES.md)
- [PERFORMANCE.md](docs/PERFORMANCE.md)

## Videre udvikling

Planlagte funktioner og forbedringer findes i [PRODUCT_REQUIREMENTS.md](docs/PRODUCT_REQUIREMENTS.md).

Projektets udviklingsmiljø og arbejdsgang er beskrevet i [DEVELOPMENT.md](docs/DEVELOPMENT.md).

## Anvendelse af AI

AI er anvendt som hjælp til udvikling, fejlfinding og dokumentation.

Anvendelsen er dokumenteret i [AI_COLLABORATION.md](docs/AI_COLLABORATION.md).

Opsætning af AI-assistenter findes i [CLAUDE.md](CLAUDE.md) og [AGENTS.md](AGENTS.md).
