# EXAM_GUIDE_FULLSTACK – Full-stack Applikationsudvikling med AI

Til den mundtlige eksamen 5.1.2027 (5 min præsentation + 20 min eksamination med ændringer i kørende kode). Guiden er
skrevet, så du selv kan finde rundt i koden. Databaser 2-guiden er [`EXAM_GUIDE.md`](EXAM_GUIDE.md); Development
Environments har [`EXAM_GUIDE_DEVENV.md`](EXAM_GUIDE_DEVENV.md).

## 1. Projektkort

```mermaid
flowchart LR
  subgraph clients[Klienter]
    web["apps/web<br/>Next.js 16<br/>portal: elev, kørelærer, admin"]
    mobile["apps/mobile<br/>Expo / React Native<br/>elev og kørelærer"]
  end
  shared["packages/shared<br/>typer, regler, datoformat,<br/>fejltekster"]
  api["apps/api<br/>NestJS 11<br/>REST under /api"]
  db[("PostgreSQL 18")]
  web -- "fetch + Bearer JWT" --> api
  mobile -- "fetch + Bearer JWT" --> api
  web -.-> shared
  mobile -.-> shared
  api -.-> shared
  api -- "TypeORM, login campus_app" --> db
```

| Mappe | Hvad du finder | Start her |
| --- | --- | --- |
| `apps/api/src` | Ét modul pr. område: `auth`, `bookings`, `lessons`, `staff`, `students`, `evaluations`, `ai`, `health` | `app.module.ts`, `bookings/bookings.service.ts` |
| `apps/api/src/database` | Migrations (skemaet), seed, databaselogins | `migrations/`, `DATABASE_TABLES.md` |
| `apps/api/test` | E2e-tests mod rigtig PostgreSQL | `bookings.e2e-spec.ts` |
| `apps/web/src/app` | Sider: `/` og `/personale` (login), `elev/`, `korelaerer/`, `admin/` | `elev/book/page.tsx` |
| `apps/web/src/components` | Fælles UI: `portal-shell`, `my-bookings`, `staff-calendar`, `new-lesson` | `my-bookings.tsx` |
| `apps/web/src/lib` | `api.ts` (fetch + token), `session.ts` (login-tilstand) | `api.ts` |
| `apps/mobile/src/app` | Skærme; `(tabs)/_layout.tsx` vælger faner efter rolle | `login.tsx`, `(tabs)/_layout.tsx` |
| `apps/mobile/src/lib` | `api.ts`, `session.tsx`, `token-storage(.web).ts`, `use-api.ts` | `session.tsx` |
| `packages/shared/src` | `api.ts` (svartyper og danske fejltekster), `domain.ts` (regler), `bookings.ts`, `format.ts`, `roles.ts` | `domain.ts` |
| `infra/` | Compose-filer, Caddyfiles, server-scripts | `docker-compose.demo.yml` |
| `.github/workflows` | `ci.yml`, `demo-images.yml`, `deploy.yml` | `ci.yml` |

**MongoDB, Neo4j og migratoren** (`apps/api/src/nosql`, `src/migrator`) hører til Databaser 2 og bruges ikke af web, app
eller demo ([`DATABASER2_SEPARATION.md`](DATABASER2_SEPARATION.md)).

## 2. Ordliste: dansk i UI'et, engelsk i koden

| UI | Kode |
| --- | --- |
| Elev, kørelærer, administrator | `student`, `instructor`, `admin` |
| Køretid / køretime, teorihold | `lesson` med `type: 'driving'` / `'theory'` |
| Booking, afbestille, aflyse (skolen) | `booking`, `cancellation` (`POST …/cancellation`) |
| Fremmøde, gennemført, udeblev | `completion`, `completed`, `no_show` |
| Gear: manuelt, automatisk, begge | `transmission`: `manual`, `automatic`, `both` |
| Smiley-evaluering, vurderingsområde | `evaluation`, `evaluation_area`, `score` 1–5 |
| Fremskridt | `progress` (viewet `student_progress`) |

## 3. Dataflow: fra knap til database

Eksempel: eleven åbner "Mine bookinger" i appen.

1. `apps/mobile/src/app/(tabs)/bookinger.tsx` kalder `useApi('/bookings')` (`src/lib/use-api.ts`).
2. `src/lib/api.ts` sender `GET {EXPO_PUBLIC_API_URL}/bookings` med `Authorization: Bearer <token>`.
3. I API'et: `JwtAuthGuard` (global) tjekker tokenet → `RolesGuard` tjekker `@Roles(Role.Student)` på
   `BookingsController`.
4. `bookings.controller.ts` → `bookings.service.ts` henter elevens egne bookinger (bruger-id fra tokenet, aldrig fra URL'en).
5. PostgreSQL via TypeORM som `campus_app`. Svaret har typen `MyBooking` fra `@campus-booking/shared`.
6. Appen grupperer med `groupBookings()` fra `shared` i Kommende, Tidligere og Afbestilte. Portalen bruger samme funktion.

## 4. Login-flow: fra bruger til JWT og roller

```mermaid
sequenceDiagram
  participant U as Bruger (app eller portal)
  participant C as Klient (session)
  participant A as API: AuthController/AuthService
  participant D as PostgreSQL
  U->>C: e-mail, password, Elev/Medarbejder
  C->>A: POST /api/auth/login {email, password, portal}
  A->>D: find bruger på e-mail
  A->>A: bcrypt.compare (også ved ukendt e-mail: samme tid)
  A->>A: forkert portal for rollen = samme 401 som forkert password
  A-->>C: { accessToken (60 min), user uden password-hash }
  C->>C: gem token (SecureStore på telefon, sessionStorage på web)
  C->>A: senere kald med Authorization: Bearer <token>
  A->>A: JwtAuthGuard → JwtStrategy.validate → { id, role }
  A->>A: RolesGuard: @Roles() på routen
  A->>A: service: ejerskab (fx kun egne bookinger)
```

| Trin | Fil |
| --- | --- |
| Login-skærm | `apps/mobile/src/app/login.tsx`, `apps/web/src/components/login-form.tsx` |
| Gemme og læse session | `apps/mobile/src/lib/session.tsx`, `token-storage.ts`/`.web.ts`; `apps/web/src/lib/session.ts` |
| Login i API'et | `apps/api/src/auth/auth.controller.ts` (`@Public()`), `auth.service.ts` |
| Globale guards | `auth/auth.module.ts` (`APP_GUARD`), `guards/jwt-auth.guard.ts`, `guards/roles.guard.ts` |
| Token → bruger | `auth/jwt.strategy.ts` (`validate` giver `{ id, role }`) |
| Faner efter rolle i appen | `apps/mobile/src/app/(tabs)/_layout.tsx` (`Tabs.Protected`) |

**Vigtigt at sige:** appen og portalen skjuler kun knapper; det er API'et, der beskytter data (guards + ejerskabstjek i
services). Tests: `auth.e2e-spec.ts`, `staff-tools.e2e-spec.ts` ("keeps student data from students and unknown ids").

## 5. Booking-flow gennem alle lag

| Lag | Fil | Hvad der sker |
| --- | --- | --- |
| UI (app) | `apps/mobile/src/app/(tabs)/(tider)/tid/[id].tsx` | Eleven bekræfter; knappen låses (ingen dobbelt-submit) |
| UI (web) | `apps/web/src/app/elev/book/page.tsx` | Samme kald fra portalen |
| Klient | `src/lib/api.ts` | `POST /api/lessons/:id/bookings` (+ `transmission` på en "begge"-tid) |
| Controller | `apps/api/src/bookings/bookings.controller.ts` | `@Roles(Student, Instructor, Admin)`; elev booker altid for sig selv; personale skal angive `studentId` |
| DTO | `bookings/dto/book-lesson.dto.ts` | Validering (class-validator); ukendte felter afvises |
| Service | `bookings/bookings.service.ts`, `bookInTransaction` | Én transaktion: lås eleven (`FOR UPDATE`) → lås lektionen → tjek regler (`booking-rules.ts`) → indsæt |
| Regler | `bookings/booking-rules.ts`, `packages/shared/src/domain.ts` | Kapacitet, overlap, højst 3 kommende køretimer, start 08–17, gear |
| Fejl | `bookings/booking-errors.ts`, `booking-error.filter.ts` | Regelbrud → 409 med kode, fx `LESSON_FULL`; teksten på dansk fra `shared` |
| Database | migration `InitialSchema` | `UQ_bookings_active_lesson_student`, `EXCL_lessons_instructor_no_overlap` som sidste forsvar |
| Tests | `apps/api/test/bookings.e2e-spec.ts` | Inkl. samtidighed: 8 elever om 3 pladser, dobbeltklik |

**Hvorfor låse i fast rækkefølge (elev → lektion)?** Så to transaktioner aldrig venter på hinanden i kryds (deadlock), og så
tjekkene læser data, som ingen anden booking kan ændre, før vi committer.

## 6. Docker Compose og udrulning

```mermaid
flowchart LR
  tag["git tag demo-…<br/>git push"] --> gha["GitHub Actions<br/>demo-images.yml"]
  gha --> ghcr[("GHCR<br/>api, web, app-images")]
  mac["Mac: scripts/demo-deploy.sh"] -- SSH --> srv["Hetzner: 06-demo.sh<br/>set-tag → preflight → up → check → verify"]
  ghcr --> srv
  srv --> compose["docker compose -f docker-compose.demo.yml<br/>demo-db, demo-api, demo-web, demo-app"]
  compose --> caddy["Produktionens Caddy<br/>HTTPS for demo- og app.demo-domænerne"]
```

Lokalt kører kun databasen i Docker (`npm run db:up`); API, portal og app kører direkte med hot reload. Detaljer:
`docs/devenv/06-containere.md` og `docs/MOBILE_DEPLOYMENT.md`. Rollback: `DEMO_TAG=demo-2026-12-16-v5 bash scripts/demo-deploy.sh`.

## 7. CI/CD-flow

`ci.yml` på hver PR: `npm ci` → format → lint → typecheck → unit → databaselogins → e2e mod PostgreSQL → `migration:check`
→ `next build`. Lokalt svarer `npm run check` til de første trin, men **ikke** til `next build` (lært 16.12). Billeder til
demoen bygges af `demo-images.yml` på `demo-*`-tags; produktionen af `deploy.yml` på `v*`-tags fra `main`.

## 8. Øv disse ændringer (med AI, men forstå hvert trin)

Til hver øvelse: lav en branch, lav ændringen, kør `npm run check`, og forklar diff'en. Fortryd bagefter med
`git checkout .` eller slet branchen.

| # | Øvelse | Filer | Hvad du skal kunne forklare |
| --- | --- | --- | --- |
| 1 | Ny tekst eller ikon på en fane i appen | `apps/mobile/src/app/(tabs)/_layout.tsx` | Expo Router: filnavn = skærm, `Tabs.Protected` |
| 2 | Ny validering: mødested højst 100 tegn | `apps/api/src/lessons/dto/create-lesson.dto.ts` (+ en e2e-test i `lessons.e2e-spec.ts`) | DTO, `ValidationPipe`, 400-svar |
| 3 | Ændre reglen "højst 3 kommende køretimer" til 4 | `.env` (`BOOKING_MAX_ACTIVE_DRIVING`), `bookings.e2e-spec.ts` | Regler som konfiguration (ADR-018) |
| 4 | Vis elevens telefonnummer i kørelærerens kalender | `apps/api/src/lessons/lesson-views.ts` → `packages/shared/src/api.ts` → `apps/web/src/components/staff-calendar.tsx` | Et felt gennem alle lag; delte typer |
| 5 | Vis antal udeblivelser i elevlisten | API'et leverer allerede `noShows` (`staff.service.ts`, fra viewet); vis det i `apps/web/src/components/student-list.tsx` | View → service → type → UI |
| 6 | Nyt endpoint `GET /api/lessons/:id` for personale | `lessons.controller.ts`, `lessons.service.ts`, `@Roles()`, ny e2e-test | Controller → service, roller, 404 |
| 7 | Ret en fejltekst på dansk | `packages/shared/src/api.ts` (fx teksten for `LESSON_FULL`) | Fejlkoder fra API'et → tekst i begge klienter |

## 9. Spørgsmål, eksaminator kan stille

| Spørgsmål | Hvor svaret står |
| --- | --- |
| Hvorfor ligger forretningslogikken i API'et og ikke i klienterne? | Afsnit 4–5; ADR-003 |
| Er jeres API MVC? | Modulær lagdelt arkitektur: controller (HTTP) → service (regler) → repository (data). Det svarer til MVC fra undervisningen, men uden View-lag: et REST API svarer med JSON, og visningen ligger i portalen og appen |
| Hvordan forhindrer I dobbeltbooking? Hvad hvis to trykker samtidig? | Afsnit 5; `bookings.e2e-spec.ts`; ADR-007, ADR-016 |
| Hvordan virker JWT, og hvor gemmes tokenet? Hvad er risikoen? | Afsnit 4; ADR-017 |
| Hvad er forskellen på autentificering og autorisation i jeres kode? | `JwtAuthGuard` vs. `RolesGuard` + ejerskab i services |
| Hvorfor en delt pakke? Hvad ligger i den? | `packages/shared`; ADR-020 |
| Hvordan virker navigationen i Expo Router (Stack, Tabs, nested Stack, route params)? | `apps/mobile/src/app`; `ARCHITECTURE.md` |
| Hvorfor Next.js App Router, og hvad er server vs. client components her? | ADR-012; `apps/web/src/app` |
| Hvordan er appen deployet, så brugere kan prøve den? | Afsnit 6; `MOBILE_DEPLOYMENT.md` |
| Hvordan har du brugt AI, og hvordan sikrer du, at AI-koden er korrekt? | `AI_COLLABORATION.md`; `devenv/09-ai-refleksion.md` |
| Hvad ville du gøre anderledes? | Rate limiting, UI-tests, mindre PR'er, Swagger |
| Hvordan virker AI-opsummeringen, og hvorfor er den slået fra på serveren? | `apps/api/src/ai`; ADR-030 |

## 10. Forslag til præsentationen (5 min)

1. Problem og brugere (30 s): køreskolen, tre roller, to klienter.
2. Live-demo (2 min): elev booker i appen → kørelærer ser bookingen i kalenderen → registrerer fremmøde og smiley → eleven
   ser evalueringen. Logins: README, "Demo-brugere".
3. Arkitektur (1 min): projektkortet (afsnit 1) og booking-flowet (afsnit 5).
4. AI-proces og kvalitet (1 min): regler i `CLAUDE.md`, CI, ét eksempel hvor CI eller iPhone-testen fangede AI'ens fejl.
5. Afrunding (30 s): hvad der kunne være bedre.
