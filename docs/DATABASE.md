# DATABASE – datamodel, constraints og lokal database

PostgreSQL 18 med TypeORM-migrations. Beslutningerne står i ADR-004, 006, 007, 015, 016, 021 og 022.
Skemaet er defineret ét sted, i `apps/api/src/database/migrations/`. Entities beskriver det samme, og
`npm run migration:check -w @campus-booking/api` (kører også i CI) fejler, hvis de to ikke stemmer overens.

## ER-diagram

```mermaid
erDiagram
  users ||--o| student_profiles : "har (kun elever)"
  users ||--o{ lessons : "underviser (instructor_id)"
  users ||--o{ bookings : "booker (student_id)"
  lessons ||--o{ bookings : "har"
  bookings ||--o| lesson_evaluations : "evalueres (kun gennemført kørsel)"
  lesson_evaluations ||--|{ lesson_evaluation_scores : "én smiley pr. område"
  evaluation_areas ||--o{ lesson_evaluation_scores : "vurderes"
  users ||--o{ lesson_evaluations : "evaluerer (evaluated_by)"
  users ||--o{ ai_student_summaries : "om eleven / bestilt af"

  users {
    uuid id PK
    varchar email UK "altid små bogstaver"
    varchar password_hash "bcrypt"
    users_role_enum role "admin | instructor | student"
    varchar first_name
    varchar last_name
    varchar phone "nullable"
    varchar booking_slug UK "nullable, kørelærerens link"
    boolean is_active "deaktivering i stedet for sletning"
    timestamptz created_at
    timestamptz updated_at
  }
  student_profiles {
    uuid user_id PK, FK
    varchar license_category "B"
    int driving_lessons_goal ">= 0, lektioner à 45 min"
    int theory_lessons_goal ">= 0"
    date start_date "nullable"
  }
  lessons {
    uuid id PK
    lessons_type_enum type "driving | theory"
    uuid instructor_id FK
    timestamptz starts_at "UTC"
    timestamptz ends_at "> starts_at"
    int capacity ">= 1, driving = 1"
    varchar location "nullable"
    lessons_transmission_enum transmission "manual | automatic | both, kun kørsel"
    lessons_status_enum status "scheduled | completed | cancelled"
    timestamptz created_at
    timestamptz updated_at
  }
  bookings {
    uuid id PK
    uuid lesson_id FK
    uuid student_id FK
    bookings_status_enum status "booked | cancelled | completed | no_show"
    bookings_transmission_enum transmission "elevens gear, kun kørsel"
    varchar instructor_note "kun efter lektionen"
    timestamptz booked_at
    timestamptz cancelled_at "sat hvis og kun hvis cancelled"
  }
  evaluation_areas {
    uuid id PK
    varchar code UK
    varchar name "kan ikke omdøbes (trigger)"
    int sort_order
    boolean is_active
  }
  lesson_evaluations {
    uuid booking_id PK, FK
    uuid evaluated_by FK
    varchar comment "nullable"
    timestamptz created_at
    timestamptz updated_at
  }
  lesson_evaluation_scores {
    uuid booking_id PK, FK
    uuid area_id PK, FK
    smallint score "1-5"
  }
  ai_student_summaries {
    uuid id PK
    uuid student_id FK
    uuid requested_by FK
    varchar provider
    varchar model
    text summary "1-4000 tegn"
    int source_lesson_count
    timestamptz created_at
  }
```

**Normalisering (3NF):** Hver tabel beskriver én ting. Elevdata ligger i `student_profiles`, så lærere og admins
ikke har tomme kolonner. Fremskridt gemmes ikke, men beregnes i viewet `student_progress` ud fra `bookings` med status
`completed` (ingen afledte data, der kan blive forkerte). Kørsel tælles i lektioner à 45 min (ADR-036). Evalueringer er
normaliseret i tre tabeller i stedet for fem faste kolonner, så et nyt vurderingsområde ikke kræver en migration (ADR-035).

**Tilføjet 2026-12-07 (ADR-029, ADR-030):** `bookings.instructor_note`, viewet `student_progress` og tabellen
`ai_student_summaries` (`id`, `student_id` FK, `requested_by` FK, `provider`, `model`, `summary`, `source_lesson_count`,
`created_at`). Se migrationen `LessonNotesProgressAi`.

## Constraints – databasen som sidste forsvarslinje

| Navn | Type | Regel | Postgres-fejlkode |
| --- | --- | --- | --- |
| `UQ_users_email` | UNIQUE | Én bruger pr. e-mail | 23505 |
| `CHK_users_email_lowercase` | CHECK | E-mail gemmes med små bogstaver, så UNIQUE også er uafhængig af store/små bogstaver | 23514 |
| `CHK_lessons_ends_after_starts` | CHECK | `ends_at > starts_at` | 23514 |
| `CHK_lessons_capacity_positive` | CHECK | `capacity >= 1` | 23514 |
| `CHK_lessons_driving_capacity_one` | CHECK | En køretime har præcis én plads (ADR-006) | 23514 |
| `EXCL_lessons_instructor_no_overlap` | EXCLUDE (GiST) | En lærer kan ikke have overlappende, ikke-aflyste lektioner. `[)` betyder, at 09-10 og 10-11 ikke overlapper (ADR-016) | 23P01 |
| `UQ_bookings_active_lesson_student` | Partial UNIQUE INDEX | Højst én *aktiv* booking pr. elev og lektion. Efter en aflysning kan eleven booke igen (ADR-007) | 23505 |
| `CHK_bookings_cancelled_at_matches_status` | CHECK | `cancelled_at` er sat, hvis og kun hvis status er `cancelled` | 23514 |
| `FK_*` | FOREIGN KEY, `ON DELETE RESTRICT` | Ingen bookinger eller lektioner uden eksisterende brugere og lektioner | 23503 |
| `CHK_student_profiles_goals_non_negative` | CHECK | Mål kan ikke være negative | 23514 |
| `CHK_bookings_note_after_lesson` | CHECK | Lærernote kun på `completed` eller `no_show` | 23514 |
| `CHK_ai_student_summaries_summary_length` | CHECK | AI-tekst 1–4000 tegn | 23514 |
| `CHK_lessons_transmission_driving_only` | CHECK | Gear kun på køretimer, og altid på køretimer (ADR-035) | 23514 |
| `UQ_users_booking_slug`, `CHK_users_booking_slug_format` | UNIQUE, CHECK | Kørelærerens link er unikt og har formatet `navn-efternavn` | 23505, 23514 |
| `UQ_evaluation_areas_code`, `CHK_evaluation_areas_code_format` | UNIQUE, CHECK | Én kode pr. område, kun små bogstaver og `_` | 23505, 23514 |
| `TRG_evaluation_areas_fixed_wording` | TRIGGER (BEFORE UPDATE) | Et vurderingsområde kan ikke omdøbes; gamle scorer bevarer deres betydning | 23514 |
| `CHK_lesson_evaluation_scores_range` | CHECK | Smiley 1–5 | 23514 |
| `PK_lesson_evaluation_scores` | Sammensat PRIMARY KEY | Én score pr. område pr. evaluering | 23505 |

Constraints er dækket af tests i `apps/api/test/database-constraints.e2e-spec.ts` og (for ADR-035) i
`apps/api/test/evaluations.e2e-spec.ts`. Regler, der kræver flere rækker (elevens egne overlap, kapacitet på teorihold,
højst tre kommende køretimer, afbestillingsfrist, elevens bookingtider 08–17), håndhæves i bookingtransaktionen med låse
(ADR-016), fordi en CHECK kun kan se én række.

## Bookingtransaktionen (ADR-007, ADR-016, ADR-018)

`apps/api/src/bookings/bookings.service.ts` booker en lektion i **én transaktion** (isolationsniveau `READ COMMITTED`,
Postgres' standard) og låser rækker i en fast rækkefølge:

| Trin | SQL (forenklet) | Hvorfor |
| --- | --- | --- |
| 1. Lås eleven | `SELECT … FROM users WHERE id = $1 FOR UPDATE` | Samme elevs bookinger behandles én ad gangen, så to samtidige bookinger af *forskellige*, overlappende lektioner ikke begge slipper igennem |
| 2. Lås lektionen | `SELECT … FROM lessons WHERE id = $1 FOR UPDATE` | Bookinger af samme lektion behandles én ad gangen, så `capacity` aldrig overskrides |
| 3. Tjek regler | Status, starttid, allerede booket, `count(*)` mod `capacity`, elevens overlap med `tstzrange && tstzrange`, max aktive køretimer | Når låsene holdes, kan ingen anden bookingtransaktion ændre det, vi lige har læst |
| 4. Indsæt | `INSERT INTO bookings …` | Det partial unique index fanger alligevel en dobbeltbooking, hvis koden skulle have en fejl (23505) |
| 5. `COMMIT` | | Låsene frigives, og den næste ventende transaktion læser de nye, committede data |

**Hvorfor fast låserækkefølge?** Hvis én transaktion låste elev → lektion og en anden lektion → elev, kunne de vente på
hinanden for evigt (deadlock). Når alle låser i samme rækkefølge, kan det ikke ske.

**Hvorfor virker det under `READ COMMITTED`?** Hver SQL-sætning ser data, der var committet, da sætningen startede.
Tællingen i trin 3 kører først, *efter* låsen i trin 2 er opnået, altså efter den forrige booking er committet.

**Aflysning** låser bookingen, tjekker ejerskab (en anden elevs booking svarer "ikke fundet"), at den er aktiv, og at
der er mindst `BOOKING_CANCELLATION_HOURS` timer til start. `status` og `cancelled_at` sættes sammen, så
`CHK_bookings_cancelled_at_matches_status` altid er opfyldt.

**Alternativer** (se ADR-016): `SERIALIZABLE` (kræver retry ved alle konflikter), `pg_advisory_xact_lock`
(mindre synlig end en rækkelås), optimistisk låsning med versionskolonne (bedre ved få konflikter, men giver fejl
i stedet for at vente) og en `EXCLUDE` på elev + tidsrum i `bookings` (stærkest, men kopierer lektionens tid).

**Indexes, som forespørgslerne bruger:** `IDX_bookings_student_id` (elevens overlap og antal køretimer),
`UQ_bookings_active_lesson_student` / `IDX_bookings_lesson_id` (antal pladser taget) og primærnøglerne til låsene.

**Tests:** `apps/api/test/bookings.e2e-spec.ts` kører mod testdatabasen. Samtidighed testes med `Promise.allSettled`:
8 elever om 3 pladser, 2 elever om én køretime, samme elev på to overlappende lektioner og et dobbeltklik.

## Databaselogins (ADR-028)

| Login | Må | Må ikke | Bruges af |
| --- | --- | --- | --- |
| `campus` (admin) | Alt (superbruger) | – | `npm run db:roles` |
| `campus_migrator` | Eje og ændre skemaet | Superbrugerhandlinger | Migrations, seed, testopsætning |
| `campus_app` | `SELECT`, `INSERT`, `UPDATE` | `DELETE`, `TRUNCATE`, DDL, migrationsloggen, `COPY ... PROGRAM` | API'et |
| `campus_readonly` | `SELECT` | Alle skrivninger | DataGrip, rapporter, NoSQL-migrator |

Kør `npm run db:roles` efter `npm run db:up` første gang. `npm run db:migrate` kører den selv bagefter, så nye tabeller
altid har de rigtige rettigheder. Se rettighederne i DataGrip eller psql med `\dp` og `\du`.

Prøv selv i DataGrip som `campus_app`: `DELETE FROM bookings;` giver `permission denied for table bookings` (42501).

## Migrations og datatab

Migrations gør skemaændringer **kontrollerede**: de er versioneret i Git, kan reviewes i en PR, køres i samme
rækkefølge alle steder og testes i CI. De **garanterer ikke mod datatab**. En migration kører præcis den SQL, den
indeholder, og fx `DROP COLUMN`, `DROP TABLE`, en typeændring eller en fejlskrevet `UPDATE` sletter eller ændrer data
for altid. `down()` i den første migration sletter alle tabeller, så `migration:revert` er destruktiv.

Det, der faktisk beskytter data:
1. **Review af SQL'en** i hver migration, også de genererede. Se særligt efter `DROP`, `ALTER … TYPE` og `RENAME`.
2. **Test** mod testdatabasen (`npm run test:e2e`) og mod en kopi af rigtige data, før produktion.
3. **Backup før migration** ved deploy: `pg_dump` køres før `migration:run` (Dag 2b). Natlig backup uden for serveren kommer Dag 8 (ADR-026).
4. **Ændringer i små, bagudkompatible trin** ("expand/contract"): tilføj en ny kolonne, flyt data, og fjern først den gamle i en senere release.
5. **Ingen `migration:revert` i produktion** uden en frisk backup og udviklerens ok (destruktiv handling, CLAUDE.md).

Sammenlignet med `synchronize`: `synchronize` ændrer skemaet automatisk ud fra entities uden review og kan slette en
kolonne bare fordi den er omdøbt i koden. Derfor er den slået fra overalt.

## Kommandoer (fra roden)

| Kommando | Hvad den gør |
| --- | --- |
| `npm run db:up` | Starter Postgres i OrbStack og venter, til den er klar |
| `npm run db:stop` | Stopper containeren (data bevares i volumen `campus-booking_db-data`) |
| `npm run db:migrate` | Kører nye migrations |
| `npm run db:seed` | Indsætter fiktive demodata. Springer over, hvis der allerede findes brugere |
| `npm run db:psql` | Åbner `psql` i containeren |
| `npm run migration:revert -w @campus-booking/api` | Ruller den seneste migration tilbage. **Destruktiv:** kører `down()`, som kan slette tabeller og data |
| `npm run migration:generate -w @campus-booking/api -- src/database/migrations/<Navn>` | Laver en ny migration ud fra ændrede entities (gennemgå den altid manuelt) |

Første gang: `cp .env.example .env`, ret passwords, og kør så `npm run db:up && npm run db:migrate && npm run db:seed`.
Testdatabasen `campus_booking_test` oprettes automatisk og genopbygges ved hver `npm run test:e2e`.

## Demo-data (kun fiktive data, ADR-031)

`npm run db:seed` laver 164 brugere, 150 elevprofiler, ca. 2.400 lektioner og ca. 2.100 bookinger. Alle bruger passwordet fra
`SEED_DEMO_PASSWORD` i din lokale `.env`. E-mails bruger `example.com`, som er reserveret til eksempler.
Erstat eksisterende demodata med `SEED_RESET=true npm run db:seed`.

| Rolle | Faste demo-brugere |
| --- | --- |
| admin | `admin@example.com`, `kontor@example.com` |
| instructor | `anna.kjaer@example.com`, `bo.lund@example.com` (+ 10 genererede) |
| student | `emma.hansen@example.com`, `frederik.nielsen@example.com`, `ida.petersen@example.com`, `oliver.madsen@example.com` (+ 146 genererede) |

## DataGrip – lokal forbindelse

1. **New → Data Source → PostgreSQL.** Download driveren, hvis DataGrip spørger.
2. Udfyld:
   - **Host:** `localhost`
   - **Port:** `5432`
   - **Authentication:** User & Password
   - **User:** `campus_readonly` (`DATABASE_READONLY_USER` i `.env`). Til ændringer: `campus_migrator`
   - **Password:** værdien af `DATABASE_READONLY_PASSWORD` i din `.env`. Vælg "Save: Forever" kun på din egen Mac.
   - **Database:** `campus_booking`
3. **Test Connection**, og tryk derefter **OK**.
4. Under fanen **Schemas** vælges `campus_booking` → `public`. Tilføj `campus_booking_test`, hvis du også vil se testdatabasen.

Databasen lytter kun på `127.0.0.1`, så den kan ikke nås fra netværket. På serveren bruges en SSH-tunnel i stedet (Dag 8, ADR-008).

### ER-diagram i DataGrip

1. Højreklik på schemaet **public** → **Diagrams → Show Diagram** (`⌥⇧⌘U`).
2. Vælg **Key columns** eller **All columns** i værktøjslinjen, alt efter hvor meget du vil se.
3. Linjerne er de fire foreign keys. Hold musen over en linje for at se constraint-navnet (fx `FK_bookings_lesson`).
4. Tabellen `migrations` er TypeORM's egen log over kørte migrations. Den kan skjules i diagrammet.

### Godt at prøve i DataGrip

```sql
-- Hvilke constraints har lessons?
SELECT conname, pg_get_constraintdef(oid) FROM pg_constraint WHERE conrelid = 'lessons'::regclass;

-- Elevernes fremskridt beregnet fra bookinger (det samme, som progress-modulet skal gøre)
SELECT u.first_name, l.type, count(*) AS completed
FROM bookings b
JOIN users u ON u.id = b.student_id
JOIN lessons l ON l.id = b.lesson_id
WHERE b.status = 'completed'
GROUP BY u.first_name, l.type;

-- Prøv selv at bryde en regel: læreren har allerede en lektion i tidsrummet → fejl 23P01
INSERT INTO lessons (type, instructor_id, starts_at, ends_at, capacity)
SELECT 'driving', instructor_id, starts_at, ends_at, 1 FROM lessons WHERE status = 'scheduled' LIMIT 1;
```
