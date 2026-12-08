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
    browser[Browser: elev, kørelærer, admin]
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
  browser -- HTTPS api.booking.campuskoreskole.dk --> caddy
  caddy -- "/api/*" --> api
  caddy -- "øvrige stier" --> web
  api -- TypeORM, campus_app --> db
  api -- campusApp-rolle --> mongo
  api -- Bolt --> neo
```

| Container | Ansvar | Teknologi |
| --- | --- | --- |
| `caddy` | Eneste container med åbne porte (80/443). TLS og routing pr. domæne | Caddy 2 |
| `web` | Portalen. Kalder `/api` på samme origin; ingen hemmeligheder i containeren | Next.js 16 |
| `api` | Forretningslogik, auth, RBAC, validering, transaktioner | NestJS 11, TypeORM, Passport-JWT |
| `db` | Data og integritet (constraints, låse, views) | PostgreSQL 18 med `btree_gist` |
| `mongo`, `neo4j` | Samme bookingfunktionalitet i dokument- og grafmodel (Databaser 2) | MongoDB 7, Neo4j 5 Community |

Databaserne har ingen porte ud af serveren; DataGrip forbinder via SSH-tunnel. Mobilappen (Expo) er næste fase.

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
| `auth` | Login (bcrypt), udstedelse af JWT, `JwtStrategy`, guards og `@Roles()` |
| `users` | Admin opretter/redigerer elever og lærere; `student_profiles` |
| `lessons` | Lektioner (køretime/teorihold), kapacitet, markér gennemført (ADR-015) |
| `bookings` | Book og aflys med transaktion, låse og regler (ADR-007, ADR-016, ADR-018) |
| `progress` | Elevens fremskridt beregnet fra `completed`-bookinger |
| `health` | `/api/health` til deploy-tjek |

Lagregler: controllers kender kun HTTP; services kender ingen HTTP-detaljer og ejer transaktioner; repositories
kender kun databasen. Moduler bruger hinanden via eksporterede services, aldrig via hinandens repositories.

## Bookingflow (det vigtigste at kunne forklare)

```mermaid
sequenceDiagram
  participant E as Elev (app)
  participant A as api: BookingsService
  participant D as PostgreSQL
  E->>A: POST /api/lessons/:id/bookings (Bearer)
  A->>D: BEGIN
  A->>D: SELECT elev FOR UPDATE
  A->>D: SELECT lektion FOR UPDATE
  A->>D: tæl aktive bookinger, tjek overlap og regler
  alt regler overholdt
    A->>D: INSERT booking (partial unique index som sidste værn)
    A->>D: COMMIT
    A-->>E: 201 Created
  else brud
    A->>D: ROLLBACK
    A-->>E: 409 Conflict / 422
  end
```

## Monorepo

```
apps/api          NestJS (CommonJS)
apps/web          Next.js
apps/mobile       Expo
packages/shared   @campus-booking/shared – roller og API-typer, bygges til dist/ (ADR-020)
infra/            docker-compose (dev og prod), Caddyfile, server-scripts
```

## Miljøer

| | Lokalt | Produktion |
| --- | --- | --- |
| CPU | ARM64 (Apple M1) | AMD64 (Hetzner CPX22) |
| Kørsel | `npm run dev` / Docker Compose via OrbStack (`DOCKER_CONTEXT=orbstack`) | Images fra GHCR bygget til `linux/amd64` i Actions |
| Database | Postgres i Docker | Postgres i Docker, kun internt netværk; DataGrip via SSH-tunnel |
| Secrets | lokal `.env` (ikke i Git) | GitHub Secrets → `.env` på serveren (`chmod 600`) |
