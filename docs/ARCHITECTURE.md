# ARCHITECTURE – campus-booking

Arkitekturen beskrevet med C4-modellen (niveau 1-3). Begrundelserne står i [`DECISIONS.md`](DECISIONS.md).
Diagrammerne er Mermaid og vises direkte på GitHub.

## Niveau 1 – Systemkontekst

```mermaid
flowchart LR
  admin([Administrator]) -- overblik, kalendere, teorihold, vurderingsområder --> sys
  instr([Kørelærer]) -- åbner tider, registrerer fremmøde, evaluerer --> sys
  stud([Elev]) -- booker og afbestiller, følger sin udvikling --> sys
  site[campuskoreskole.dk<br/>WordPress] -- links: Elevlogin, Book køretid --> sys
  sys[["Campus Booking<br/>booking- og undervisningssystem"]]
```

Hjemmesiden linker kun til portalen; der er ingen dataintegration (betaling, e-mail og automatisk elevoprettelse er P1/P2
i `PRODUCT_REQUIREMENTS.md`).

## Niveau 2 – Containere (produktion, ADR-034 og ADR-035)

```mermaid
flowchart TB
  subgraph clients[Klienter]
    browser[Browser: elev, kørelærer, admin<br/>Next.js-portalen]
    app[Mobilapp: elev og kørelærer<br/>React Native / Expo]
  end
  subgraph server[Hetzner CPX22 · Docker Compose]
    caddy[Caddy<br/>TLS via Let's Encrypt, reverse proxy]
    web[web<br/>Next.js 16, standalone]
    api[api<br/>NestJS 11 · REST]
    db[(PostgreSQL 18<br/>primær database)]
    mongo[(MongoDB 7<br/>replica set, sammenligning)]
    neo[(Neo4j 5<br/>sammenligning)]
  end
  browser -- HTTPS booking.campuskoreskole.dk --> caddy
  app -- "HTTPS api.booking.campuskoreskole.dk (Bearer JWT)" --> caddy
  caddy -- "/api/*" --> api
  caddy -- "øvrige stier" --> web
  api -- TypeORM, campus_app --> db
  api -- campusApp-rolle --> mongo
  api -- Bolt --> neo
```

Diagrammet viser produktionen (Databaser 2-versionen). Full-stack-versionen kører i et isoleret demomiljø på samme server:
egen Compose-projekt med `demo-db`, `demo-api`, `demo-web` og `demo-app` (mobilappens web-build), bag produktionens Caddy
(ADR-038, [`MOBILE_DEPLOYMENT.md`](MOBILE_DEPLOYMENT.md), [`devenv/03-arkitektur.md`](devenv/03-arkitektur.md)). Begge klienter bruger
det samme API og de samme typer fra `@campus-booking/shared`; al forretningslogik ligger i API'et.

| Container | Ansvar | Teknologi |
| --- | --- | --- |
| `caddy` | Eneste container med åbne porte (80/443). TLS og routing pr. domæne | Caddy 2 |
| `web` | Portalen. Kalder `/api` på samme origin; ingen hemmeligheder i containeren | Next.js 16 |
| `api` | Forretningslogik, auth, RBAC, validering, transaktioner | NestJS 11, TypeORM, Passport-JWT |
| `db` | Data og integritet (constraints, låse, views) | PostgreSQL 18 med `btree_gist` |
| `mongo`, `neo4j` | Samme bookingfunktionalitet i dokument- og grafmodel (Databaser 2) | MongoDB 7, Neo4j 5 Community |

Databaserne har ingen porte ud af serveren; DataGrip forbinder via SSH-tunnel.

## Niveau 3 – Komponenter i `api`

```mermaid
flowchart LR
  req[HTTP-request] --> guard[JwtAuthGuard + RolesGuard]
  guard --> pipe[ValidationPipe + DTO]
  pipe --> ctrl[Controller]
  ctrl --> svc[Service]
  svc --> repo[Repository · TypeORM]
  repo --> pg[(PostgreSQL)]
  svc -. fejl .-> filter[Globalt exception filter]
```

| Modul | Ansvar |
| --- | --- |
| `auth` | Login (bcrypt), udstedelse af JWT, `JwtStrategy`, globale guards (`JwtAuthGuard`, `RolesGuard`) og `@Roles()` |
| `users` | Entiteterne `users` og `student_profiles` |
| `lessons` | Lektioner (køretime/teorihold), liste med filtre, personalekalender, markér gennemført, aflys (ADR-029, ADR-036) |
| `bookings` | Book og afbestil i én transaktion med låse og regler; fejlkoder via `BookingErrorFilter` (ADR-007, ADR-016, ADR-018) |
| `students` | Elevens fremskridt (viewet `student_progress`) og evalueringer |
| `evaluations` | Vurderingsområder og smileyevalueringer af gennemførte køretimer (ADR-035) |
| `staff` | Kørelærerliste, admins oversigt og elevliste |
| `ai` | AI-opsummeringer af elevens forløb, gemt i `ai_student_summaries` (ADR-030) |
| `nosql`, `migrator` | Samme bookingfunktionalitet i MongoDB og Neo4j, og migreringen fra Postgres (Databaser 2) |
| `health` | `/api/health` til deploy-tjek |
| `database`, `config`, `common` | Migrations, seed, databaseroller; validering af `.env`; pagination og fælles hjælpere |

Lagregler: controllers kender kun HTTP; services kender ingen HTTP-detaljer og ejer transaktioner; repositories
kender kun databasen. Moduler bruger hinanden via eksporterede services, aldrig via hinandens repositories.

## Bookingflow (det vigtigste at kunne forklare)

Sekvensdiagrammet følger én booking fra elevappen gennem lagene i API'et. Status- og fejlkoderne er de faktiske fra
koden (`BookingErrorFilter`: ikke fundet → 404, ikke tilladt → 403, ugyldigt input → 400, brud på en regel → 409).

```mermaid
sequenceDiagram
  autonumber
  participant App as Elevapp (Expo)
  participant G as JwtAuthGuard + RolesGuard
  participant P as ValidationPipe + ParseUUIDPipe
  participant C as BookingsController
  participant S as BookingsService
  participant D as PostgreSQL
  App->>G: POST /api/lessons/:lessonId/bookings<br/>Authorization: Bearer, { "transmission": "manual" }
  alt intet eller udløbet token
    G-->>App: 401 Unauthorized
  else rollen er ikke student
    G-->>App: 403 Forbidden
  end
  G->>P: request
  alt ugyldigt id eller ukendt felt i body (BookLessonDto)
    P-->>App: 400 Bad Request
  end
  P->>C: book(user, lessonId, dto)
  C->>S: book(user.id, lessonId, transmission)
  S->>D: BEGIN (READ COMMITTED)
  S->>D: SELECT elev FOR UPDATE
  S->>D: SELECT lektion FOR UPDATE
  Note over S,D: Fast låserækkefølge elev → lektion forhindrer deadlocks.<br/>lock_timeout 3 s på campus_app.
  S->>S: regler: planlagt, i fremtiden, 08–17, gear
  S->>D: allerede booket? optaget plads? overlap? højst 3 kommende køretimer?
  alt en regel brydes
    S->>D: ROLLBACK
    S-->>App: 404 LESSON_NOT_FOUND · 400 GEAR_REQUIRED ·<br/>409 LESSON_FULL, ALREADY_BOOKED, STUDENT_OVERLAP,<br/>MAX_ACTIVE_DRIVING, OUTSIDE_STUDENT_HOURS, GEAR_NOT_OFFERED,<br/>LESSON_NOT_BOOKABLE, LESSON_IN_PAST
  else alt i orden
    S->>D: INSERT booking (status booked)<br/>UQ_bookings_active_lesson_student er sidste værn
    S->>D: COMMIT
    S-->>C: booking
    C-->>App: 201 Created
  end
  Note over App: useFocusEffect henter ledige tider og<br/>Mine bookinger igen, når skærmen får fokus
```

### Bookingens tilstande

En booking slettes aldrig (app-loginet har ikke `DELETE`, ADR-028); den skifter status. Tilstandene er
`bookings_status_enum`, og overgangene sker kun i services, hver i én transaktion.

```mermaid
stateDiagram-v2
  [*] --> booked: Elev booker<br/>POST /lessons/:id/bookings → 201
  booked --> cancelled: Elev afbestiller mindst 24 t før<br/>POST /bookings/:id/cancellation → 200
  booked --> cancelled: Kørelærer/admin aflyser lektionen<br/>POST /lessons/:id/cancellation
  booked --> completed: Lektionen markeres gennemført<br/>POST /lessons/:id/completion
  booked --> no_show: Gennemført, eleven står i noShowStudentIds
  completed --> [*]
  no_show --> [*]
  cancelled --> [*]
  note right of booked
    Afbestilling under 24 t før start:
    409 CANCELLATION_TOO_LATE
    Afbestilling af ikke-booket: 409 NOT_CANCELLABLE
    Efter afbestilling kan eleven booke igen
    (partial unique index gælder kun booked)
  end note
  note right of completed
    Kun completed og no_show kan få en note
    (CHK_bookings_note_after_lesson); kun completed
    køretimer kan evalueres. cancelled_at er sat
    netop når status er cancelled (CHK-constraint).
  end note
```

Lektionen har sin egen, enklere livscyklus: `scheduled` → `completed` (når den er startet) eller `scheduled` →
`cancelled` (før start). Kun `scheduled`, fremtidige lektioner kan bookes (`LESSON_NOT_BOOKABLE`, `LESSON_IN_PAST`).

### Mobilappens navigation

```mermaid
flowchart TD
  root["Root Stack (_layout.tsx)<br/>Stack.Protected efter session"] -->|ingen session| login[login.tsx]
  root -->|session| tabs["Tab Navigator ((tabs)/_layout.tsx)"]
  tabs --> tider["Tider: nested Stack ((tider)/_layout.tsx)"]
  tider --> list["index.tsx: ledige tider<br/>FlatList, filtre"]
  list -->|"router.push + route params"| detail["tid/[id].tsx: bookingdetaljer<br/>Bekræft booking"]
  tider --> teori["teori.tsx: tilmelding til teori"]
  tabs --> bookinger["bookinger.tsx: kørsel og teori,<br/>Kommende/Tidligere/Afbestilte, filter"]
  tabs --> fremskridt["fremskridt.tsx: progression"]
  tabs --> profil["profil.tsx: konto, Log ud"]
  tabs -.->|"medarbejder (Tabs.Protected)"| overblik["overblik.tsx: næste elev, kommende"]
  tabs -.-> kalender["Kalender: nested Stack<br/>uge, dag, lektion [id]"]
  tabs -.-> opret["opret.tsx: elevsøgning, opret og book"]
  tabs -.-> elever["Elever: søgning, elevprofil [id]"]
```

Eleven ser Tider, Mine bookinger, Fremskridt og Profil. Kørelærer og admin ser Overblik, Kalender, Opret, Elever og
Profil. Fanerne vælges med `Tabs.Protected` ud fra rollen i sessionen; API'et håndhæver rettighederne uanset hvad appen
viser.

## Monorepo

```
apps/api          NestJS (CommonJS)
apps/web          Next.js
apps/mobile       Expo
packages/shared   @campus-booking/shared – roller, API-typer, fejltekster og datoformat; bygges til dist/ (ADR-020)
bruno/            Bruno-samling til elevens flow mod API'et
infra/            docker-compose (dev og prod), Caddyfile, server-scripts
```

## Miljøer

| | Lokalt | Produktion |
| --- | --- | --- |
| CPU | ARM64 (Apple M1) | AMD64 (Hetzner CPX22) |
| Kørsel | `npm run dev` / Docker Compose via OrbStack (`DOCKER_CONTEXT=orbstack`) | Images fra GHCR bygget til `linux/amd64` i Actions |
| Database | Postgres i Docker | Postgres i Docker, kun internt netværk; DataGrip via SSH-tunnel |
| Secrets | lokal `.env` (ikke i Git) | GitHub Secrets → `.env` på serveren (`chmod 600`) |
