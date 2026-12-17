# apps/api – REST API (NestJS 11)

Backend for Campus Booking: login med JWT, roller, booking, lektioner, evalueringer, elevprofiler og AI-opsummeringer
mod PostgreSQL 18 (TypeORM). Al forretningslogik og alle rettighedstjek ligger her.

| Mappe | Indhold |
| --- | --- |
| `src/auth` | Login, JWT, globale guards (`JwtAuthGuard`, `RolesGuard`), `@Roles()` og `@Public()` |
| `src/bookings` | Bookingmotoren: transaktion, låse og bookingregler |
| `src/lessons` | Lektioner: liste, kalender, opret, ret, aflys, gennemfør, noter |
| `src/staff`, `src/students` | Elevsøgning, elevprofil, fremskridt, admin-overblik |
| `src/evaluations` | Smiley-evalueringer og vurderingsområder |
| `src/ai` | AI-opsummering af elevforløb (slået fra på serveren) |
| `src/database` | Migrations, seed, databaselogins (`roles.ts`) |
| `src/nosql`, `src/migrator` | Databaser 2: MongoDB, Neo4j og migratoren (bruges ikke af web og app) |
| `test` | E2e-tests mod en rigtig PostgreSQL |

Start, test og endpoints: se [rodens README](../../README.md) (afsnittene "Lokal installation", "Test og kvalitet" og
"Endpoints").
