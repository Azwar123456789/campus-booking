# PLAN – MVP, arkitektur og 10-dages plan

Kilden til projektets plan. Ændringer i planen skrives her (og begrundes i `DECISIONS.md`).

> **Gælder fra 2026-12-07:** Projektet bruges til to eksamener. Afsnittet *Databaser 2 – handlingsplan* nedenfor har
> forrang frem til 12. december. Den oprindelige 10-dages plan længere nede gælder for *webudvikling med AI* (aflevering 18/12).

## Produktfase (fra 2026-12-07)

Produktvision, gap-analyse og P0/P1/P2: `docs/PRODUCT_REQUIREMENTS.md`. Udgangspunkt: tag `exam-verified-2026-12-07`.
Eksamenskravene har forrang; synopsen (10/12) går forud for P1.

| Dag | Opgave | Branch | Status |
| --- | --- | --- | --- |
| 7/12 | Ret serververifikation (stdin), produktkrav, gap-analyse | `fix/server-check-stdin`, `feat/p0-portal` | Færdig |
| 7/12 | P0: migration (gear, slug, smileys), API, web-portal for elev/kørelærer/admin, web i produktion | `feat/p0-portal` | Kode færdig, typecheck + lint grønne; e2e afventer verify |
| 8/12 | verify + CI, merge, deploy, DNS for booking-domænet, produktionsverifikation | – | |
| 8–10/12 | Synopsis (udvikleren skriver); smileys/gear som eksempel på skemaudvidelse med constraints og trigger | – | |
| 11/12 | Øve mundtlig: demo i portalen + DataGrip | – | |
| efter 12/12 | P1 i prioriteret rækkefølge, derefter P2 | | |

## Databaser 2 – handlingsplan (KEA 9941202)

**Datoer:** synopsis afleveres **10/12**, mundtlig eksamen **12/12**, aflevering webudvikling med AI **18/12**. Solo er godkendt.

**Krav:** både projektbeskrivelsen (`Databases2 - Project.docx`) og Introduction-slides fra 2026 opfyldes, hvor de afviger
(se `CURRICULUM.md`, afsnit 1). Checkliste: `REQUIREMENTS.md`, afsnit *Databaser 2*.

**Ændringer efter aflevering:** KEA-kataloget kræver kun, at projektet ligger i Git under eksamen. Der er ikke fundet en
regel om, at koden fryses ved aflevering af synopsen. Ved aflevering sættes tagget `synopsis-2026-12-10`, så synopsens
henvisninger altid kan findes. Rettelser efter 10/12 laves kun som fejlrettelser og noteres i `PROJECT_STATUS.md`.
Skal bekræftes med underviserne.

### Prioritering

| # | Opgave | Branch | Skal være klar | Status |
| --- | --- | --- | --- | --- |
| 1 | Plan, checkliste, `CURRICULUM.md` | `feat/db-exam-plan` | 7/12 | I gang |
| 2 | Databasekonti efter least privilege (admin, migrator, app, readonly) | `feat/db-roles` | 8/12 | |
| 3 | Seed med ≥ 100 realistiske, syntetiske rækker pr. entitet + performance-datasæt | `feat/seed-volume` | 8/12 | |
| 4 | Lektionsmodul: filtrering, pagination, opret, gennemfør (transaktion over 2 tabeller), lærernoter, fremskridts-view | `feat/lessons` | 8/12 | |
| 5 | Indexanalyse med `EXPLAIN` og `EXPLAIN ANALYZE`, ny index-migration, `docs/PERFORMANCE.md` | `feat/index-analysis` | 9/12 | |
| 6 | AI: opsummering af elevens forløb, gemt i databasen (Ollama lokalt, testudbyder i CI) | `feat/ai-summaries` | 9/12 | |
| 7 | MongoDB og Neo4j: datamodel, samme kernefunktionalitet som Postgres, `docs/ALTERNATIVES.md` | `feat/nosql` | 9/12 | |
| 8 | Migrator-applikation: Postgres → MongoDB og Neo4j med validering | `feat/migrator` | 9/12 | |
| 9 | Produktion på Hetzner: images, compose, HTTPS, deploy fra GitHub Actions, backup | `feat/deploy` | 9/12 (kræver server) | |
| 10 | Synopsis (udvikleren skriver, Claude giver feedback) | – | **10/12** | |
| 11 | Demo-scripts i DataGrip: isolationsniveauer, phantom read, deadlock, privilegier | `feat/demo-sql` | 11/12 | |
| 12 | Prøveeksamen og præsentation (10 min) | – | 11/12 | |

**Inden synopsen (10/12):** 1–9 implementeret, testet og dokumenteret, så synopsen kan henvise til reel kode og målinger.
**Efter synopsen (11/12):** 11–12 og fejlrettelser. Intet nyt, som synopsen ikke beskriver.

**Verifikation:** Claudes miljø har ikke Docker eller netværk til npm. Alt, der kræver database, MongoDB, Neo4j eller nye
pakker, køres på udviklerens Mac med `scripts/verify-db-exam.sh`, som skriver resultaterne til `.verify/`.

## Eksamenskrav i korte træk

Fra *Eksamensprojekt – krav og format* (fuld matrix i `REQUIREMENTS.md`):

- Bedømmelse: **forståelse, struktur og kodedesign** – ikke produktet. Kunne navigere i et komplekst projekt.
- Full-stack: web i **Next.js**, mobil i **React Native**, backend i **Nest.js**. Database og hosting frit valgt.
- Login + oprette/redigere data, som andre brugere bruger. Flere understøttende libraries. "Professionelt opbygget".
- Deployet, så brugere kan prøve den uden source code og udviklingsværktøjer.
- Ingen rapport: README.md med fast indhold (for censor / for brugere / for udviklere / for AI).
- Struktureret AI-proces med kvalitetssikring; AI bruges også under eksamen.
- Eksamen: teoretiske spørgsmål + praktiske ændringer i den kørende kode (forventet: kort præsentation + eksamination).

## MVP (MoSCoW)

**Must** (deployet og demonstrerbart senest Dag 8)
1. Login for alle tre roller; RBAC håndhævet i API'et.
2. Admin: opret/rediger elever og kørelærere.
3. Instructor/admin: opret lektioner (køretime eller teorihold med kapacitet).
4. Elev (mobil): se ledige tider, booke, aflyse egen booking.
5. Bookingregler i backend: ingen dobbeltbooking, kapacitet, aflysningsfrist (fx 24 t), elev ser kun egne bookinger.
6. Instructor: markér lektion som gennemført.
7. Elev: dashboard med næste aktivitet og fremskridt (gennemførte køre-/teoritimer mod mål).
8. Web: liste-/ugevisning af lektioner og bookinger.
9. Swagger, seed med fiktive data, tests af bookinglogik.
10. Docker Compose, Hetzner, HTTPS, GitHub Actions CI/CD, README.

**Should:** WebSocket-liveopdatering af kalender · admin-dashboard med nøgletal · natlig `pg_dump` + gendannelsestest · rollback via image-tag.
**Could:** drag-and-drop-kalender, push-notifikationer, e-mails, teoriemne-checkliste.
**Won't:** betaling, booking af køreprøve, App Store-udgivelse, integration med køreskolens hjemmeside.

## Arkitektur

Modulær monolit: ét NestJS-API med feature-moduler (`auth`, `users`, `lessons`, `bookings`, `progress`, `health`)
og to tynde klienter. Request-flow: **guard → pipe → controller → service → repository → PostgreSQL**.

- Controllers: kun HTTP. Services: forretningsregler og transaktioner. Repositories: TypeORM.
- Globalt exception filter → ensartet fejl-JSON (`statusCode`, `message`, `error`).
- `@nestjs/config` validerer `.env` ved opstart.
- Bevidst fravalgt: CQRS, event sourcing, microservices, eget domain-lag.

## Database (udkast)

| Tabel | Vigtigste kolonner | Relationer |
| --- | --- | --- |
| `users` | id, email UNIQUE, password_hash, role ENUM(admin, instructor, student), first_name, last_name, phone, created_at | – |
| `student_profiles` | user_id PK+FK, license_category, driving_lessons_goal, theory_lessons_goal, start_date | 1:1 users |
| `lessons` | id, type ENUM(driving, theory), instructor_id FK, starts_at, ends_at (UTC), capacity, location, status | N:1 users (instructor) |
| `bookings` | id, lesson_id FK, student_id FK, status ENUM, booked_at, cancelled_at | N:1 lessons, N:1 users (student) |

- Fremskridt beregnes ud fra `bookings` med status `completed` (gemmes ikke).
- Aflysning = status `cancelled` (ingen sletning).
- Dobbeltbooking forhindres i tre lag – se ADR-007.

## Deployment

Hetzner CPX22 (Ubuntu 24.04) · Docker Compose (Caddy, web, api, postgres + volumes) · Let's Encrypt via Caddy (ADR-034; oprindeligt planlagt med Nginx) ·
GitHub Actions: lint → test → build → push til GHCR → SSH-deploy · UFW: kun 22/80/443 · DataGrip via SSH-tunnel.

| Subdomæne | Indhold |
| --- | --- |
| `booking.<campus-domæne>` | Next.js web (admin + instructor) |
| `api.booking.<campus-domæne>` | NestJS API + Swagger på `/api/docs` |
| `app.booking.<campus-domæne>` | Expo web-build af elev-appen |

**CPU-arkitektur (åbent emne, Dag 2):** Lokalt kører vi ARM64 (Apple M1), på Hetzner CPX22 AMD64.
Produktions-images bygges derfor i GitHub Actions til `linux/amd64` og aldrig på Mac'en. Native moduler som `bcrypt`
installeres inde i image'et (`npm ci` i Dockerfile), og en lokal `node_modules` kopieres ikke ind (`.dockerignore`).
Lokale images (ARM64) bruges kun til udvikling.

**Migrations ved deploy (Dag 2b):** `pg_dump` før `migration:run`, så en fejlslagen migration kan gendannes.

Dev vs prod: dev kører `docker compose up` med hot reload og lokal `.env`; prod kører færdige images, secrets fra
GitHub Secrets → `.env` på serveren (`chmod 600`), migrations ved deploy, generiske fejlbeskeder.

## Mobil

Udvikling: Expo Go på udviklerens iPhone (samme Expo-konto i CLI og Expo Go) + iOS Simulator, hvis Xcode og diskplads tillader.
Censor: Expo web-build på `app.`-subdomænet (primær), Android APK via EAS Build (sekundær), live-demo på iPhone.
TestFlight: fravalgt indtil videre.

## 10-dages plan

| Dag | Fokus | Færdigt når | Skal kunne forklares |
| --- | --- | --- | --- |
| 1 | Krav, arkitektur, repo-skelet | Issues + milestones på GitHub; monorepo med apps/api, apps/web, apps/mobile, packages/shared; lint/format/typecheck; CI kører lint + test; ARCHITECTURE.md med C4 | Monorepo, NestJS-moduler, C4 |
| 2 | Database + første deploy | Entities + første migration; seed; Compose lokalt; DataGrip lokalt; Hetzner-server, SSH-nøgler, UFW, reverse proxy (endte som Caddy, ADR-034), DNS, HTTPS; `/api/health` live via Actions | Normalisering, migrations vs synchronize, Docker-netværk, DNS |
| 3 | Auth + RBAC | Login, bcrypt, JWT-strategi, RolesGuard, ejerskabstjek; e2e for 401/403 | Authentication vs authorization, JWT-indhold, token-lagring |
| 4 | Bookingmotor | lessons + bookings endpoints; transaktion + lås + constraints; aflysningsfrist; Swagger; unit + samtidighedstest | Race condition, transaktion, isolation |
| 5 | Web | Login, elever, lektioner, ugevisning, markér gennemført; deployet | Server vs client components, TanStack Query |
| 6 | Mobil | Login, dashboard, book, aflys, profil; web-build live; første APK | Navigation, secure storage, API-URL i prod |
| 7 | Integration + kvalitet | Ens fejlhåndtering; e2e-flow elev → lærer; evt. WebSockets | Exception filters, fejl fra DB til UI |
| 8 | Produktion færdig | Fuld CI/CD; backup + gendannelse; rollback; DataGrip via SSH-tunnel | Fra `git push` til live |
| 9 | Review + dokumentation | Code review, OWASP-tjek, docs, README komplet, tag `v1.0.0` | Alle ADR'er med alternativer |
| 10 | Eksamenstræning | Prøveeksamen, 3+ live-ændringer, præsentation øvet | Navigere og ændre under pres |

Hver dag slutter med opdateret `PROJECT_STATUS.md`, alt merget via PR og 3-5 forståelsesspørgsmål.
Er en dag færdig tidligt, går vi videre.

## Risici

| Risiko | Modtræk |
| --- | --- |
| Scope for stort | MoSCoW; én bookingmotor; Should først efter Dag 8 |
| Censor kan ikke køre mobil-appen | Web-build + APK, afprøvet Dag 6 |
| Samtidige bookinger | Transaktion + `FOR UPDATE` + constraints + test |
| Secrets i Git | `.gitignore`, GitHub Secrets, secret scanning |
| Deploy for sent | Health endpoint live Dag 2 |
| ARM64-image på AMD64-server ("exec format error") | Byg kun i Actions med `--platform linux/amd64`; `npm ci` i Dockerfile; `.dockerignore` |
| AI-kode der ikke kan forklares | PR-review + daglige forståelsesspørgsmål |
| Påvirkning af køreskolens hjemmeside/e-mail | Kun nye A/AAAA-records; intet andet i DNS ændres |
