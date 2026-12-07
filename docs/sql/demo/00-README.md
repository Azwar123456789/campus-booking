# Demo-scripts til den mundtlige eksamen

Transaktionsøvelserne 1–8 fra undervisningen (`transactions_sql_scripts/`, MySQL) skrevet om til vores egne tabeller i
PostgreSQL. Åbn to konsoller i DataGrip mod `campus_booking` som `campus_migrator` (Session 1 og Session 2), og kør
linjerne i den rækkefølge, numrene angiver. Kør `SEED_RESET=true npm run db:seed` bagefter, hvis du har ændret data.

| Fil | Viser | Pensum |
| --- | --- | --- |
| `01-overbooking.sql` | Lost update / overbooking uden lås, og hvordan `FOR UPDATE` forhindrer det | TX s. 16–19, ADR-007 |
| `02-isolation-levels.sql` | Dirty, non-repeatable og phantom reads i Postgres, og hvordan de adskiller sig fra MySQL | TX s. 20–26 |
| `03-serializable.sql` | Write skew, som `SERIALIZABLE` afviser med fejl `40001` | TX s. 23 |
| `04-deadlock.sql` | Deadlock ved omvendt låserækkefølge (`40P01`), og den faste rækkefølge, der undgår den | TX s. 29–30, ADR-016 |
| `05-rollback.sql` | En fejl midt i en transaktion: Postgres afbryder hele transaktionen | TX s. 10–12 |
| `06-privileges.sql` | Least privilege: hvad `campus_app` og `campus_readonly` ikke må | SEC s. 18–24, ADR-028 |
