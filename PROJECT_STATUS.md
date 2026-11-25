# PROJECT_STATUS

_Sidst opdateret: 2026-11-25 (Dag 1 implementeret, afventer review af PR)_

## Overblik

| Dag | Fokus | Status |
| --- | --- | --- |
| 0 | Analyse, beslutninger, projektmappe, bootstrap | Færdig |
| 1 | Krav, arkitektur, repo-skelet, GitHub issues/milestones | Afventer review (PR #12, #13) |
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

## I gang – Dag 1

- GitHub: milestones Dag 1-10 og issues #1-#11 (ét pr. Dag 1-opgave og ét pr. senere dag).
- PR #12 (issue #1): ADR-012-020 og `docs/ARCHITECTURE.md` (C4 niveau 1-3 og bookingflow).
- PR #13 (issue #2, bygger oven på #12): monorepo-skelet, oprettet med de officielle generatorer:
  - `apps/api` (NestJS 11.x), `apps/web` (Next.js 16.4, Tailwind 4), `apps/mobile` (Expo SDK 58, Expo Router)
    og `packages/shared` (roller, ADR-020).
  - Fælles Prettier, ESLint pr. app, `typecheck` i alle workspaces, root-script `npm run check`.
  - GitHub Actions CI kører format:check, lint, typecheck, test og test:e2e.
- **Verificeret lokalt:** `npm run check` er grøn. Det dækker format, lint, typecheck i alle fire workspaces,
  1 unit-test og 1 e2e-test (NestJS' standardtests). CI på GitHub er ikke set grøn endnu.
- Merge-rækkefølge: #12 først, derefter #13.

## Mangler / åbne punkter

Beslutning 1-10 er afklaret i ADR-012-020 (2026-11-25). Tilbage:

- **Dag 2:** Domænenavn (ADR-009) og endelig CX23-pris før bestilling. CX23 er godkendt som udgangspunkt.
- **Dag 2:** ARM64 lokalt mod AMD64 på Hetzner. Images bygges i Actions til `linux/amd64` (se `docs/PLAN.md`, Deployment).
- **Dag 2:** OrbStack startes, og `DOCKER_CONTEXT=orbstack` sættes i projektets scripts. Den globale context ændres ikke.
- **Udvikleren:** npm-cachen `~/.npm` indeholder 187 filer ejet af root, sandsynligvis fra en tidligere `sudo npm`.
  Derfor fejler `npm install` med EACCES. Agenten brugte en midlertidig cache. Ret det selv med
  `sudo chown -R $(id -u):$(id -g) ~/.npm`.
- `npm audit`: 21 moderate sårbarheder, alle i udviklingsværktøjer fra skabelonerne. Gennemgås ved sikkerhedstjekket Dag 9,
  ikke med `audit fix --force`.
- Lille fejl i `scripts/check-env.sh`: den viser en tom linje for nvm i stedet for "NOT INSTALLED".
- Eksamensdato og afleveringsfrist (udvikleren tilføjer).
- Bookingregler fra den rigtige køreskole. Indtil da bruges foreløbige standardværdier (ADR-018).

## Kendte fejl

Ingen endnu.

## Testresultater

Ingen endnu.

## Deploymentstatus

Kode: privat repo https://github.com/Azwar123456789/campus-booking (`main`). Ingen server endnu. Accepteret som udgangspunkt: Hetzner CX23 (2 vCPU, 4 GB, Ubuntu 24.04). Bestilles af udvikleren Dag 2
efter fælles gennemgang. DNS: tre nye A/AAAA-records hos Simply.com; eksisterende hjemmeside og e-mail røres ikke.

## Hvad udvikleren har lært

- Eksamen bedømmer forståelse, struktur og kodedesign – ikke produktet.
- En shell læser PATH-ændringer i `~/.zshrc` først ved næste start. Derfor fandt agentens shell ikke `claude`.
- `.nvmrc` og en projektspecifik Docker-context holder projektet adskilt fra andre projekter på samme Mac.

## Hvad udvikleren endnu ikke forstår / skal øve

- (udfyldes løbende)

## Næste konkrete opgave

Review og merge PR #12 og derefter #13, og tjek, at CI er grøn. Derefter Dag 2 (issue #3).
