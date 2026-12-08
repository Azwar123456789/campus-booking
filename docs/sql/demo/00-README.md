# Demonstrationer til den mundtlige eksamen

Alle demonstrationer kører mod den **lokale** udviklingsdatabase med fiktive demodata. Ingen af dem forbinder til
produktionen. Har en demo ændret data, nulstilles de med `SEED_RESET=true npm run db:seed` (afvises af scriptet, hvis
databasen ikke er lokal).

**Forberedelse (én gang før eksamen):**

```bash
cd ~/Documents/campus-booking
npm run db:up && npm run nosql:up             # Postgres, MongoDB og Neo4j lokalt
SEED_RESET=true npm run db:seed               # friske demodata
npm run nosql:migrate                         # kopi til MongoDB og Neo4j med validering
```

DataGrip: to konsoller (Session 1 og Session 2) mod `campus_booking` på `localhost:5432` som `campus_migrator`, en tredje
som `campus_app` til demo 06. MongoDB Compass: `MONGODB_MIGRATOR_URI` fra `.env`. Neo4j Browser: http://localhost:7474.

## SQL i DataGrip (transaktionsøvelserne fra undervisningen skrevet om til vores tabeller)

| Fil | Viser | Pensum |
| --- | --- | --- |
| `01-overbooking.sql` | To samtidige bookinger: lost update uden lås, og hvordan `FOR UPDATE` forhindrer overbooking | TX s. 16–19, ADR-007 |
| `02-isolation-levels.sql` | Dirty, non-repeatable og phantom reads i Postgres, og forskellen til MySQL | TX s. 20–26 |
| `03-serializable.sql` | Write skew, som `SERIALIZABLE` afviser med `40001` | TX s. 23 |
| `04-deadlock.sql` | Deadlock ved omvendt låserækkefølge (`40P01`), og den faste rækkefølge, der undgår den | TX s. 29–30, ADR-016 |
| `05-rollback.sql` | `COMMIT` og `ROLLBACK`: en fejl midt i en transaktion afbryder hele transaktionen | TX s. 10–12 |
| `06-privileges.sql` | Least privilege: hvad `campus_app` og `campus_readonly` ikke må | SEC s. 18–24, ADR-028 |
| `07-constraints.sql` | Otte constraints og en trigger afviser ugyldige data; alt rulles tilbage til sidst | DATABASE.md |

## Øvrige demonstrationer (Terminal, Compass, Neo4j Browser)

| Emne | Sådan | Hvad der skal ses |
| --- | --- | --- |
| `EXPLAIN ANALYZE` og index | `bash scripts/perf-analysis.sh` (bygger `campus_booking_perf` med ~330.000 lektioner), åbn `docs/sql/perf/02-explain.sql` i DataGrip mod den database | Seq Scan → Index Scan, Buffers, tid før/efter (`docs/PERFORMANCE.md`) |
| Samme spørgsmål i tre databaser | `docs/ALTERNATIVES.md`, afsnit 3: SQL i DataGrip, pipelines i Compass (Aggregations), Cypher i Neo4j Browser | Joins vs. indlejrede dokumenter vs. stier |
| Samme svar fra API'et | `curl` mod `/api/lessons`, `/api/mongo/lessons`, `/api/neo4j/lessons` med et token (`docs/DATABASE.md`) | Identiske lister og fremskridt |
| Migratorens validering | `npm run nosql:migrate` | Tabellen med 11 kontroller; exit-kode 2 ved afvigelse |
| Backup og gendannelse | `bash scripts/db-backup.sh && bash scripts/db-restore-test.sh` | `pg_dump` fra ét snapshot; gendannet i en midlertidig database med samme antal rækker |
| Docker | `docker --context orbstack compose -f infra/docker-compose.yml ps`, `docker image ls`, `docker volume ls`, `docker network inspect campus-booking_default` | Containere, images, navngivne volumes (data overlever en genstart), internt netværk |
| Hele kæden | `bash scripts/verify-db-exam.sh` | 16 trin, log i `.verify/` |

Produktionen vises kun læsende: https://booking.campuskoreskole.dk og `bash scripts/verify-production.sh`. Kør aldrig
demo-scripts mod serveren.
