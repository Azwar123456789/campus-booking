# DATABASE_TABLES – de otte tabeller én ad gangen

Gennemgået 2026-12-17 mod de fire migrations i `apps/api/src/database/migrations/` og mod koden (søgning på hver tabel og
kolonne i `apps/api/src`, `apps/web/src` og `apps/mobile/src`). ER-diagrammet står i [`DATABASE.md`](DATABASE.md); denne
fil er opslagsværket: hvad hver tabel er til, og hvem der bruger den.

**Konklusion:** alle tabeller, kolonner, relationer, indexes, view, trigger og funktion bruges og har et formål. Der
foreslås ingen databaseændringer. En ændring ville kræve en ny migration, skulle udrulles til demoen og ville ændre den
database, som Databaser 2 blev bedømt på.

Fælles for alle tabeller:

- Primærnøgler er `uuid` med `gen_random_uuid()` (ADR-021), undtagen hvor nøglen er en anden tabels id (1:1).
- Alle fremmednøgler er `ON DELETE RESTRICT`, så historik ikke kan forsvinde ved en fejl. Eneste undtagelse:
  `lesson_evaluation_scores` slettes sammen med sin evaluering (`CASCADE`).
- Tider er `timestamptz` (gemmes i UTC, vises i Europe/Copenhagen).
- App-loginet `campus_app` må `SELECT`, `INSERT` og `UPDATE`, men ikke `DELETE` eller ændre skemaet (ADR-028).

## 1. `users`

**Formål:** alle personer i systemet: elever, kørelærere og administratorer i én tabel, adskilt af `role`.

| Kolonne | Type | Regel |
| --- | --- | --- |
| `id` | uuid | PK `PK_users` |
| `email` | varchar(254) | `UQ_users_email`, `CHK_users_email_lowercase` (altid små bogstaver) |
| `password_hash` | varchar(60) | bcrypt, cost 12; sendes aldrig ud af API'et |
| `role` | enum `users_role_enum` | admin, instructor, student |
| `first_name`, `last_name` | varchar(100) | påkrævet |
| `phone` | varchar(20) | valgfri |
| `is_active` | boolean | standard `true`; deaktivering i stedet for sletning |
| `booking_slug` | varchar(50) | valgfri, `UQ_users_booking_slug`, `CHK_users_booking_slug_format`; kørelærerens bookinglink |
| `created_at`, `updated_at` | timestamptz | `updated_at` sættes af TypeORM ved hver opdatering |

**Relationer:** 1:1 til `student_profiles`; 1:N til `lessons` (som kørelærer), `bookings` (som elev),
`lesson_evaluations` (som evaluerende) og `ai_student_summaries` (som elev og som bestiller).

**Bruges af:** `auth.service` (`POST /auth/login`, `GET /auth/me`), `staff.service` (`GET /students`,
`/students/:id/profile`, `/instructors`, `/admin/students`, `/admin/overview`), `lessons.service`, `bookings.service`,
`evaluations.service`, seed og `rotate-demo-password.ts`.

**Understøtter:** login i portal og app, elevsøgning (navn, e-mail, telefon), elevprofil, kørelærerlisten i filtret,
"Book køretid"-link med valgt kørelærer (`?korelaerer=<slug>` på web).

## 2. `student_profiles`

**Formål:** oplysninger, der kun gælder elever, så kørelærere og admins ikke har tomme kolonner (3NF).

| Kolonne | Type | Regel |
| --- | --- | --- |
| `user_id` | uuid | PK `PK_student_profiles` og FK `FK_student_profiles_user` → `users.id` (1:1) |
| `license_category` | varchar(5) | standard `B` |
| `driving_lessons_goal`, `theory_lessons_goal` | integer | `CHK_student_profiles_goals_non_negative` |
| `start_date` | date | valgfri |

**Bruges af:** `staff.service` (elevprofil og elevlister), viewet `student_progress` (målene), seed.

**Understøtter:** fremskridtsbjælker ("19 af 19 + 1 ekstra"), elevprofilen på web og i appen (kategori, startdato).

## 3. `lessons`

**Formål:** én tid hos én kørelærer: en køretime (kapacitet 1) eller et teorihold (kapacitet > 1). Én bookingmotor for
begge (ADR-006).

| Kolonne | Type | Regel |
| --- | --- | --- |
| `id` | uuid | PK `PK_lessons` |
| `type` | enum `lessons_type_enum` | driving, theory |
| `instructor_id` | uuid | FK `FK_lessons_instructor` → `users.id` |
| `starts_at`, `ends_at` | timestamptz | `CHK_lessons_ends_after_starts` |
| `capacity` | integer | `CHK_lessons_capacity_positive`, `CHK_lessons_driving_capacity_one` (køretime = 1) |
| `location` | varchar(200) | valgfrit mødested |
| `status` | enum `lessons_status_enum` | scheduled, completed, cancelled |
| `transmission` | enum `lessons_transmission_enum` | manual, automatic, both; `CHK_lessons_transmission_driving_only` |
| `created_at`, `updated_at` | timestamptz | `updated_at` bruges i admin-overblikket ("aflyst af skolen, 30 dage") |

**Indexes og constraints:** `IDX_lessons_starts_at` (alle kalender- og listeforespørgsler; ca. 690 gange hurtigere i
forsøg E1, `PERFORMANCE.md`), `EXCL_lessons_instructor_no_overlap` (GiST med `btree_gist`: en kørelærer kan aldrig have to
overlappende, ikke-aflyste tider).

**Bruges af:** `lessons.service` (`GET /lessons`, `/lessons/calendar`, `POST /lessons`, `PATCH /lessons/:id`,
`/lessons/:id/participants`, `/completion`, `/cancellation`), `bookings.service`, `staff.service`, `ai-summaries.service`.

**Understøtter:** ledige tider (app og portal), kørelærerens kalender (uge og dag), Opret køretid, redigering og aflysning,
teorihold.

## 4. `bookings`

**Formål:** en elevs deltagelse i en lektion. Tabellen er N:M-forbindelsen mellem elever og lektioner.

| Kolonne | Type | Regel |
| --- | --- | --- |
| `id` | uuid | PK `PK_bookings` |
| `lesson_id` | uuid | FK `FK_bookings_lesson` → `lessons.id` |
| `student_id` | uuid | FK `FK_bookings_student` → `users.id` |
| `status` | enum `bookings_status_enum` | booked, cancelled, completed, no_show |
| `booked_at` | timestamptz | standard `now()` |
| `cancelled_at` | timestamptz | `CHK_bookings_cancelled_at_matches_status` (sat netop når status er cancelled) |
| `instructor_note` | varchar(1000) | `CHK_bookings_note_after_lesson`; kørelærerens note |
| `transmission` | enum `bookings_transmission_enum` | elevens valg på en "begge"-tid |

**Indexes:** `UQ_bookings_active_lesson_student` (partial unique på aktive bookinger: ingen dobbeltbooking, men eleven kan
booke igen efter afbestilling), `IDX_bookings_student_id` (elevens bookinger og overlap), `IDX_bookings_lesson_id`
(deltagere og kalender).

**Bruges af:** `bookings.service` (`GET /bookings`, `POST /lessons/:lessonId/bookings`, `POST /bookings/:id/cancellation`;
transaktion med låse elev → lektion), `lessons.service` (fremmøde, aflysning, noter), `evaluations.service`,
`staff.service`, `progress.service` via viewet.

**Understøtter:** booking og afbestilling, Mine bookinger (Kommende, Tidligere, Afbestilte), kørelærerens "book til elev",
fremmøde og udeblivelse, noter.

## 5. `evaluation_areas`

**Formål:** de fem områder, der gives smileys i (betjening af bilen, orientering, placering, hastighed, selvstændighed).
Referencedata fra migrationen.

| Kolonne | Type | Regel |
| --- | --- | --- |
| `id` | uuid | PK `PK_evaluation_areas` |
| `code` | varchar(40) | `UQ_evaluation_areas_code`, `CHK_evaluation_areas_code_format` |
| `name` | varchar(100) | kan ikke ændres (trigger) |
| `sort_order` | integer | rækkefølge i UI'et |
| `is_active` | boolean | deaktiveres i stedet for at slettes |
| `created_at` | timestamptz | |

**Trigger og funktion:** `TRG_evaluation_areas_fixed_wording` kalder `evaluation_areas_fixed_wording()` og afviser
omdøbning, så gamle evalueringer bevarer deres betydning (ADR-035, `docs/sql/demo/07-constraints.sql`).

**Bruges af:** `evaluations.service` (`GET/POST/PATCH /evaluation-areas`). **Understøtter:** smiley-skemaet på web og i
appen, admin "Vurdering".

## 6. `lesson_evaluations`

**Formål:** én evaluering pr. gennemført køretime, med kommentar.

| Kolonne | Type | Regel |
| --- | --- | --- |
| `booking_id` | uuid | PK og FK `FK_lesson_evaluations_booking` → `bookings.id` (1:1) |
| `evaluated_by` | uuid | FK `FK_lesson_evaluations_evaluated_by` → `users.id` |
| `comment` | varchar(1000) | valgfri |
| `created_at`, `updated_at` | timestamptz | `updated_at` vises som evalueringstidspunkt |

**Bruges af:** `evaluations.service` (`PUT /bookings/:id/evaluation`, `GET /students/:id/evaluations`), `staff.service`.
**Understøtter:** kørelærerens evaluering (web og app), elevens "Min udvikling" / Fremskridt.

## 7. `lesson_evaluation_scores`

**Formål:** én smiley (1–5) pr. område pr. evaluering.

| Kolonne | Type | Regel |
| --- | --- | --- |
| `booking_id` | uuid | del af PK; FK → `lesson_evaluations.booking_id` (CASCADE) |
| `area_id` | uuid | del af PK; FK → `evaluation_areas.id` |
| `score` | smallint | `CHK_lesson_evaluation_scores_range` (1–5) |

**Bruges af:** `evaluations.service`. **Understøtter:** smileys og udviklingstabellen.

## 8. `ai_student_summaries`

**Formål:** AI-genererede opsummeringer af en elevs forløb, gemt med oprindelse (udbyder, model, antal lektioner), så de
kan efterprøves (Databaser 2 krav DB18, ADR-030).

| Kolonne | Type | Regel |
| --- | --- | --- |
| `id` | uuid | PK |
| `student_id`, `requested_by` | uuid | FK → `users.id` |
| `provider`, `model` | varchar(20), varchar(100) | hvilken AI der skrev teksten |
| `summary` | text | `CHK_ai_student_summaries_summary_length` (1–4.000 tegn) |
| `source_lesson_count` | integer | `CHK_ai_student_summaries_source_count` (≥ 0) |
| `created_at` | timestamptz | |

**Index:** `IDX_ai_student_summaries_student_created` (nyeste opsummering pr. elev).

**Bruges af:** `ai-summaries.service` (`POST/GET /students/:id/ai-summaries`). **Understøtter:** AI-opsummering i
admins elevliste på web. Funktionen er slået fra på serveren (`AI_PROVIDER=disabled`); seed'en indeholder syntetiske
opsummeringer.

## View: `student_progress`

Beregner pr. elev: mål, gennemførte køretimer i 45-minutters enheder, gennemført teori, udeblivelser og kommende
bookinger. Gemmes aldrig, så tallene altid stemmer med bookingerne (ADR-036). Bruges af `progress.service`
(`GET /students/:id/progress`) og `staff.service` (elevlister).

## Øvrige elementer

| Element | Formål |
| --- | --- |
| Extension `btree_gist` | Gør `EXCL_lessons_instructor_no_overlap` mulig (lighed på uuid i et GiST-index) |
| 6 enum-typer | Gyldige værdier for rolle, lektionstype og -status, bookingstatus og gear (to typer) |
| Tabellen `migrations` | TypeORM's liste over kørte migrations |
| Fire databaselogins | `campus`, `campus_migrator`, `campus_app`, `campus_readonly` (ADR-028, `role-statements.ts`) |

## Overflødige elementer? Vurdering

| Kandidat | Vurdering |
| --- | --- |
| `lessons.capacity` for køretimer | Altid 1, men nødvendig for teorihold; reglen håndhæves med CHECK. Behold |
| `updated_at` på `users`, `lessons`, `lesson_evaluations` | Bruges (admin-overblik, evalueringstidspunkt, sporbarhed). Behold |
| `users.booking_slug` | Bruges af bookinglinket på web. Behold |
| `student_profiles.license_category`, `start_date` | Vises på elevprofilen. Behold |
| `ai_student_summaries` | Kun aktiv lokalt, men kræves af Databaser 2 (DB18) og Full-stack (U6). Behold |
| Indexes | Hver er målt og begrundet i `PERFORMANCE.md`; et partial index (forsøg E5) blev bevidst ikke oprettet. Behold |
| Manglende audit-log | Kendt mangel (`SECURITY.md`), ikke en oprydningsopgave |
