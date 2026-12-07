# REQUIREMENTS – requirements matrix

Kilde: **E** = eksamensbeskrivelsen "Eksamensprojekt – krav og format", **U** = undervisningsmaterialet, **P** = projektets egne krav.
Status opdateres løbende: ☐ ikke startet · ◐ i gang · ☑ færdig og verificeret.

| # | Krav | Kilde | Bevis i projektet | Dag | Status |
| --- | --- | --- | --- | --- | --- |
| R1 | Web i Next.js, mobil i React Native, backend i Nest.js | E | apps/web, apps/mobile, apps/api | 1-7 | ◐ |
| R2 | Frontends med forskellige roller | E | Web: admin + instructor. Mobil: student | 3-6 | ☐ |
| R3 | Login + oprette/redigere data som andre bruger | E | Lærere opretter tider, elever booker, lærere ser bookinger | 3-6 | ☐ |
| R4 | Database modelleret professionelt | E, U | ER i 3NF, migrations, constraints, seed | 2 | ◐ |
| R5 | Authentication | E, U | bcrypt + JWT | 3 | ☐ |
| R6 | RBAC i backend + ejerskabstjek | P, U | JwtAuthGuard, RolesGuard, @Roles() | 3 | ☐ |
| R7 | REST efter HTTP-principper | U | Ressource-URL'er, statuskoder, DTO-validering | 4 | ☐ |
| R8 | Samtidige bookinger håndteres | P | Transaktion + rækkelås + DB-constraint, test | 4 | ☐ |
| R9 | Flere understøttende libraries, begrundet | E | DECISIONS.md | løbende | ◐ |
| R10 | Professionel struktur og kodedesign | E | Modulær monolit, lag, DI, C4 | alle | ◐ |
| R11 | Deployet uden source code | E | Live web, API, elev-app web-build på HTTPS | 2, 8 | ☐ |
| R12 | Mobil-app kan afprøves af censor | E | Web-build + APK + iPhone-demo | 6, 8 | ☐ |
| R13 | CI/CD og containerisering | U, P | Actions → GHCR → Hetzner | 2, 8 | ☐ |
| R14 | Database ikke offentlig | P | Ingen DB-port ude, SSH-tunnel | 8 | ☐ |
| R15 | README: navn + GitHub-brugernavn | E | README "For eksaminator og censor" | 1 | ☑ |
| R16 | README: formål, live-links, demo-brugere | E | README "For brugere" | 1, 9 | ◐ |
| R17 | README: installation, arkitektur, naming, mappestruktur | E | README "For udviklere" | 1, 9 | ◐ |
| R18 | README: alle endpoints + brugere/roller | E | Endpoint-tabel | 4, 9 | ☐ |
| R19 | README: opsætning af AI-agenter | E | AGENTS.md, CLAUDE.md | 1 | ☑ |
| R20 | Struktureret AI-proces med kvalitetssikring | E | AI_COLLABORATION.md, PR'er, CI | alle | ◐ |
| R21 | Praktiske ændringer i kørende kode til eksamen | E | Træning Dag 10 | 10 | ☐ |
| R22 | Navigere og forklare arkitekturen | E | ARCHITECTURE.md, daglige spørgsmål | alle | ☐ |
| R23 | Git-workflow | U | Issues, branches, PR'er, tags | alle | ◐ |
| R24 | Tests og statisk analyse | U | Jest, Supertest, ESLint, typecheck i CI | 4, 7 | ◐ |
| R25 | Kun fiktive data | P | Seed-script | 2 | ☑ |
| R26 | Realtime (Should) | U | WebSocket gateway | 7 | ☐ |

## Databaser 2 (KEA 9941202) – eksamenschecklist

Kilder: **D** = projektbeskrivelsen `Databases2 - Project.docx`, **S** = Introduction-slides 2026, **K** = KEA-kataloget.
Status: ☐ mangler · ◐ implementeret, men ikke verificeret på udviklerens Mac eller i produktion · ☑ implementeret og verificeret.
Pensumhenvisninger står i `CURRICULUM.md`. Verifikation: `bash scripts/verify-db-exam.sh` (resultat i `.verify/summary.txt`).

| # | Krav | Kilde | Bevis i projektet | Status |
| --- | --- | --- | --- | --- |
| DB1 | Begrundet valg af databaseteknologi | D, K | ADR-004, `CURRICULUM.md` | ☑ |
| DB2 | Design og fysisk database | D | `docs/DATABASE.md`, migrations | ☑ |
| DB3 | Seed med realistiske data, ≥ 20 rækker pr. entitet | D | `seed.ts` | ☑ |
| DB4 | ≥ 100 poster pr. entitet, genereret til den relationelle database | S | `seed.ts` | ☑ |
| DB5 | Integration via ORM eller native queries | D, S | TypeORM + parameteriseret SQL | ☑ |
| DB6 | Transaktioner, hvor flere operationer hører sammen | D, S | Booking, aflysning, gennemførelse | ☑ |
| DB7 | Indexes, hvor der filtreres, med dokumenteret effekt | D, S | `docs/PERFORMANCE.md` | ☑ |
| DB8 | Password hashing | D | bcrypt cost 12 | ☑ |
| DB9 | Beskyttelse mod SQL injection | D | Parametre, DTO-validering | ☑ |
| DB10 | Admin-konto | D | Rolle `campus` | ☑ |
| DB11 | App-konto med mindste rettigheder | D | Rolle `campus_app` | ☑ |
| DB12 | Design i 2 andre databaseteknologier | D | `docs/ALTERNATIVES.md` | ☑ |
| DB13 | Samme funktionalitet implementeret i relationel, dokument og graf | S | `/api/*`, `/api/mongo/*`, `/api/neo4j/*` | ☑ |
| DB14 | Sammenligning: fordele, ulemper, integritet, normalisering, sikkerhed, komplekse queries | D | `docs/ALTERNATIVES.md` | ☑ |
| DB15 | Stærke eksempelqueries i hvert design | D | `docs/ALTERNATIVES.md` | ☑ |
| DB16 | Migrationsproces til de to andre databaser | D | `docs/ALTERNATIVES.md` | ☑ |
| DB17 | Migrator-applikation med validering | S | `apps/api/src/migrator` | ☑ |
| DB18 | AI-genererede data gemt i domænemodellen | S | `ai_student_summaries` | ☑ |
| DB19 | Pagination, filtrering, sortering; ingen endpoints med ubegrænsede data | S | `GET /api/lessons`, `GET /api/admin/students` (pagineret og søgbar i databasen); kalenderen er begrænset til 14 dage. Elevens egne lister (bookinger, evalueringer) er afgrænset af én elevs forløb | ☑ |
| DB20 | Integrationstests mod rigtig database, inkl. transaktioner | S | `apps/api/test` | ☑ |
| DB21 | Udviklingsmiljø i Docker Compose | D, S | `infra/docker-compose.yml` | ☑ |
| DB22 | Produktionsmiljø i skyen (web-app + database) | D, S | Hetzner: API + 3 databaser verificeret 7/12 (29/29). Bookingportal og DNS klar; sættes til ☑, når `verify-production.sh` er grøn efter deploy af `feat/p0-portal` | ◐ |
| DB23 | Backup og testet gendannelse | U (Security) | `scripts/db-backup.sh` | ☑ |
| DB24 | Synopsis 3–5 normalsider: kontekst, valg, refleksion | K | Afleveres 10/12 | ☐ |
| DB25 | Projektet tilgængeligt i Git under eksamen | K | GitHub + tag `synopsis-2026-12-10` | ◐ |
| DB26 | Mundtlig: 10 min oplæg + 15 min eksamination | K | Øves 11/12 | ☐ |

