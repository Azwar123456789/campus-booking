# ARCHITECTURE – campus-booking

Arkitekturen beskrevet med C4-modellen (niveau 1-3). Begrundelserne står i [`DECISIONS.md`](DECISIONS.md).
Diagrammerne er Mermaid og vises direkte på GitHub.

## Niveau 1 – Systemkontekst

```mermaid
flowchart LR
  admin([Administrator]) -- administrerer elever og lærere --> sys
  instr([Kørelærer]) -- opretter lektioner, markerer gennemført --> sys
  stud([Elev]) -- ser ledige tider, booker, aflyser --> sys
  sys[["campus-booking<br/>booking- og administrationssystem"]]
```

Systemet har ingen integrationer med andre systemer (betaling, e-mail og køreskolens hjemmeside er fravalgt, se `PLAN.md` "Won't").

## Niveau 2 – Containere

```mermaid
flowchart TB
  subgraph clients[Klienter]
    browserWeb[Browser: admin/kørelærer]
    phone[iPhone/Android: Expo Go eller APK]
    browserApp[Browser: elev-app web-build]
  end
  subgraph server[Hetzner CX23 · Docker Compose]
    nginx[Nginx<br/>TLS, reverse proxy]
    web[web<br/>Next.js 16]
    app[app<br/>statiske filer fra Expo web-build]
    api[api<br/>NestJS 11 · REST · Swagger]
    db[(PostgreSQL<br/>volume, ingen ekstern port)]
  end
  browserWeb -- HTTPS booking.&lt;domæne&gt; --> nginx
  browserApp -- HTTPS app.booking.&lt;domæne&gt; --> nginx
  phone -- HTTPS api.booking.&lt;domæne&gt; · Bearer --> nginx
  browserApp -- HTTPS api.booking.&lt;domæne&gt; · Bearer --> nginx
  nginx --> web
  nginx --> app
  nginx --> api
  web -- internt Docker-netværk · Bearer --> api
  api -- TypeORM --> db
```

| Container | Ansvar | Teknologi |
| --- | --- | --- |
| `web` | UI for admin og kørelærer. Holder JWT i httpOnly-cookie og kalder API'et fra serveren (ADR-017) | Next.js 16, Tailwind, TanStack Query |
| `app` | Elev-appen som web-build til censor | Expo, Expo Router |
| Mobil-app | Elev-appen på telefon (Expo Go eller APK) | Expo, `expo-secure-store` |
| `api` | Al forretningslogik, auth, RBAC, validering | NestJS 11, TypeORM, Passport-JWT |
| `db` | Data og integritet (constraints, låse) | PostgreSQL med `btree_gist` |
| `nginx` | TLS (Let's Encrypt) og routing pr. subdomæne | Nginx |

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
infra/            docker-compose, nginx, scripts (Dag 2)
```

## Miljøer

| | Lokalt | Produktion |
| --- | --- | --- |
| CPU | ARM64 (Apple M1) | AMD64 (Hetzner CX23) |
| Kørsel | `npm run dev` / Docker Compose via OrbStack (`DOCKER_CONTEXT=orbstack`) | Images fra GHCR bygget til `linux/amd64` i Actions |
| Database | Postgres i Docker | Postgres i Docker, kun internt netværk; DataGrip via SSH-tunnel |
| Secrets | lokal `.env` (ikke i Git) | GitHub Secrets → `.env` på serveren (`chmod 600`) |
