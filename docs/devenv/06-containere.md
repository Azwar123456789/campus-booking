# 06 – Containerisering og Docker Compose

Docker bruges i tre sammenhænge: lokal udvikling (kun databaserne), produktion og det isolerede demomiljø. Applikationen
selv kører lokalt direkte på Node (hurtig hot reload) og i containere på serveren.

## Images (multi-stage Dockerfiles)

| Image | Dockerfile | Byggefase | Kørefase | Særligt |
| --- | --- | --- | --- | --- |
| api | `apps/api/Dockerfile` | `node:24-bookworm-slim`: alle afhængigheder, byg `shared` og `api` | Samme base, kun produktionsafhængigheder (`npm ci --omit=dev`), kører som `node`-brugeren | `HEALTHCHECK` mod `/api/health` |
| web | `apps/web/Dockerfile` | Byg Next.js med `output: standalone` | Kun `server.js`, `.next/static` og `public` | Ingen hemmeligheder i imaget |
| app | `apps/mobile/Dockerfile` | `expo export --platform web` med API-adressen som build-argument | `caddy:2` serverer de statiske filer; alle ukendte stier giver `index.html` (single-page app) | Kun til demoen |

Alle bygges i GitHub Actions til `linux/amd64` (serveren), aldrig på udviklerens ARM-Mac. Baseimages hentes fra AWS'
offentlige spejl af Docker Hubs officielle images, efter at Docker Hub afviste GitHubs runnere 16.12.

## Compose-filer

| Fil | Bruges til | Services | Vigtige valg |
| --- | --- | --- | --- |
| `infra/docker-compose.yml` | Lokal udvikling (OrbStack) | `db`; `mongo`, `neo4j` bag profilen `nosql` | Port kun på `127.0.0.1`; navngivne volumes; healthcheck; init-script opretter testdatabasen |
| `infra/docker-compose.prod.yml` | Produktion på Hetzner | `caddy`, `web`, `api`, `db`; `mongo`, `neo4j` bag `nosql` | Kun Caddy har porte (80/443); databaser kun i Docker-netværket; `restart: unless-stopped`; hukommelsesgrænse på `web` og begrænset Neo4j-heap |
| `infra/docker-compose.demo.yml` | Isoleret demo | `demo-db`, `demo-api`, `demo-web`, `demo-app` | Eget projektnavn `campus-demo`, egen volume, ingen porte; netværket `campus-demo-edge` til Caddy; images med `demo-*`-tag |
| `infra/docker-compose.prod-with-demo.yml` | Tillæg til produktionen | `caddy`, `demo-edge` | Giver produktionens Caddy adgang til demo-netværket uden at ændre produktionens egne filer |

**Kommandoer lokalt** (fra roden; scripts sætter `DOCKER_CONTEXT=orbstack`, så andre Docker-projekter ikke påvirkes):
`npm run db:up`, `db:stop`, `db:psql`, `nosql:up`.

## Konkrete erfaringer

- **Postgres 18 og volumes:** data ligger i `/var/lib/postgresql/18/docker`, så volumen monteres ét niveau op (ADR-021).
- **Healthcheck før migrationer:** første demo-opstart fik `ECONNREFUSED`, fordi migrationerne startede, mens `initdb` kørte
  på en Unix-socket. Rettet med `pg_isready -h 127.0.0.1` og `start_period` (`a6cc198`).
- **Profiler:** MongoDB og Neo4j starter kun med `nosql`-profilen, så den aktive app og demoen ikke betaler for dem.
- **Hukommelse:** serveren har 4 GB RAM; demoen har `mem_limit` pr. service (api 384 MB, web 256 MB, app 64 MB) og brugte
  ca. 150 MB i alt efter V7 (`.verify/demo-deploy-20261216T225300.log`).
- **Rate limits:** Docker Hub begrænser anonyme pulls; fælles CI-maskiner rammer grænsen. Løsning: et spejl.
