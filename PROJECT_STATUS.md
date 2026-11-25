# PROJECT_STATUS

_Sidst opdateret: 2026-11-25 (Dag 1 færdig)_

## Overblik

| Dag | Fokus | Status |
| --- | --- | --- |
| 0 | Analyse, beslutninger, projektmappe, bootstrap | Færdig |
| 1 | Krav, arkitektur, repo-skelet, GitHub issues/milestones | Færdig |
| 2 | Database + første deploy (health endpoint live på HTTPS) | Ikke startet |
| 3 | Auth + RBAC | Ikke startet |
| 4 | Bookingmotor, transaktioner, Swagger, tests | Ikke startet |
| 5 | Web (Next.js) | Ikke startet |
| 6 | Mobil (Expo) | Ikke startet |
| 7 | Integration, fejlhåndtering, e2e | Ikke startet |
| 8 | Fuld CI/CD, backup, rollback, DataGrip via SSH-tunnel | Ikke startet |
| 9 | Code review, sikkerhed, dokumentation, v1.0.0 | Ikke startet |
| 10 | Eksamenstræning | Ikke startet |

## Færdigt

- Analyse og projektplan (Claude-dokument "campus-booking – Analyse og projektplan (Dag 0)"), nu samlet i `docs/PLAN.md`.
- Eksamensbeskrivelsen læst; requirements matrix i `docs/REQUIREMENTS.md`.
- Beslutninger ADR-001-011 i `docs/DECISIONS.md` (domæne, TestFlight og fælles kontekst besluttet 2026-11-25).
- Projektmappe oprettet med CLAUDE.md, AGENTS.md, README-skabelon, docs og `scripts/check-env.sh`.
- Claude Code 2.1.332 installeret på udviklerens Mac (`~/.local/bin`) og startet i projektmappen.
- Bootstrap (`docs/BOOTSTRAP.md` trin 1-4):
  - Miljøtjek i `docs/ENVIRONMENT.md`. Node 24 og npm 11 genbruges (`.nvmrc` = `24`).
  - `gh` 2.105.0 installeret med udviklerens ok.
  - Git-repo på `main` og privat GitHub-repo https://github.com/Azwar123456789/campus-booking (HTTPS).
  - Navn og GitHub-brugernavn udfyldt i README og AGENTS.

- **Dag 1** (issue #1 og #2, PR #12 og #13 merget af udvikleren):
  - Milestones Dag 1-10 og issues #1-#11 på GitHub.
  - ADR-012-020 og `docs/ARCHITECTURE.md` (C4 niveau 1-3 og bookingflow).
  - Monorepo: `apps/api` (NestJS 11), `apps/web` (Next.js 16.4, Tailwind 4), `apps/mobile` (Expo SDK 58)
    og `packages/shared`.
  - Prettier, ESLint, typecheck og CI (format, lint, typecheck, test, e2e, `next build`).
  - `docs/SECURITY.md` med audit-vurdering.

## I gang

- Intet. Dag 2 starter, når beslutningerne til Dag 2 er afklaret.

## Mangler / åbne punkter

Tilbage efter ADR-012-026:

- **Før PR (b) på Dag 2:** domænenavn (ADR-009), e-mail til Let's Encrypt (ADR-025) og godkendelse af CX23-prisen (ADR-026).
- **Dag 8:** hvor backup opbevares uden for serveren, og hvordan den krypteres (ADR-026).
- **Dag 2:** ARM64 lokalt mod AMD64 på Hetzner. Images bygges i Actions til `linux/amd64` (se `docs/PLAN.md`, Deployment).
- **Dag 2:** OrbStack startes, og `DOCKER_CONTEXT=orbstack` sættes i projektets scripts. Den globale context ændres ikke.
- `npm audit`: 21 moderate fund, ingen i produktion for api/web/shared (se `docs/SECURITY.md`). Gennemgås igen Dag 9.
- Lille fejl i `scripts/check-env.sh`: den viser en tom linje for nvm i stedet for "NOT INSTALLED".
- Eksamensdato og afleveringsfrist (udvikleren tilføjer).
- Bookingregler fra den rigtige køreskole. Indtil da bruges foreløbige standardværdier (ADR-018).

## Kendte fejl

Ingen endnu.

## Testresultater

2026-11-25, `main` @ `0a3d8b8`:
- CI-run 45717408395 er grøn.
- Lokalt: `npm ci` med normal cache (npm-cachen er rettet af udvikleren), `npm run check` og `next build` er grønne.
- 1 unit-test og 1 e2e-test (NestJS' standardtests). Der er endnu ingen tests af egen forretningslogik (de kommer Dag 3-4).

## Deploymentstatus

Kode: privat repo https://github.com/Azwar123456789/campus-booking (`main`). Ingen server endnu. Accepteret som udgangspunkt: Hetzner CX23 (2 vCPU, 4 GB, Ubuntu 24.04). Bestilles af udvikleren Dag 2
efter fælles gennemgang. DNS: tre nye A/AAAA-records hos Simply.com; eksisterende hjemmeside og e-mail røres ikke.

## Hvad udvikleren har lært

- Eksamen bedømmer forståelse, struktur og kodedesign – ikke produktet.
- En shell læser PATH-ændringer i `~/.zshrc` først ved næste start. Derfor fandt agentens shell ikke `claude`.
- `.nvmrc` og en projektspecifik Docker-context holder projektet adskilt fra andre projekter på samme Mac.
- Dag 1:
  - npm workspaces giver én lockfile og ét `node_modules` med links mellem pakkerne.
  - Stacked PR'er skal merges med merge commit i rækkefølge.
  - Generatorkode skal også gennemgå lint og typecheck.
  - `npm audit --omit=dev` skelner mellem produktions- og udviklingsrisiko.

## Skal kunne forklares til eksamen (Dag 1)

- C4 niveau 1-3, og hvorfor arkitekturen er en modulær monolit frem for microservices (ADR-003).
- Hvad npm workspaces gør, og hvorfor `shared` bygges til CommonJS (ADR-002, ADR-020).
- Hvad CI kører, og hvorfor `main` kun ændres via PR.
- ADR-016 (låserækkefølge) og ADR-017 (cookie, CSRF, `sessionStorage`) på idéniveau.

## Hvad udvikleren endnu ikke forstår / skal øve

- (udfyldes løbende)

## Næste konkrete opgave

Dag 2 (issue #3), del (a) efter merge af denne PR: entities, første migration, seed,
Docker Compose lokalt via OrbStack og derefter server, DNS, HTTPS og `/api/health` live via Actions.
