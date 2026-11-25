# PROJECT_STATUS

_Sidst opdateret: 2026-11-25 (Dag 0 færdig, bootstrap gennemført)_

## Overblik

| Dag | Fokus | Status |
| --- | --- | --- |
| 0 | Analyse, beslutninger, projektmappe, bootstrap | Færdig |
| 1 | Krav, arkitektur, repo-skelet, GitHub issues/milestones | Ikke startet |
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

## I gang

- Intet. Dag 1 starter, når udvikleren har gennemgået miljørapporten og arkitekturen.

## Mangler / åbne punkter

Fra gennemgangen af projektfilerne 2026-11-25 (afklares senest den angivne dag):

- **Dag 1:** ADR'er mangler for Next.js 16, Expo Router og TanStack Query. CLAUDE.md kræver en begrundelse for hvert library.
- **Dag 2:** Værdierne i status-ENUM'erne for `lessons` og `bookings` er ikke defineret. Det er uklart, om "markér lektion som
  gennemført" ændrer lektionens eller bookingernes status, og hvordan fremmøde på teorihold registreres.
- **Dag 2:** ADR-007 lag 3 kræver Postgres-extensionen `btree_gist`, og constraintet bør se bort fra aflyste lektioner.
- **Dag 2:** ARM64 lokalt mod AMD64 på Hetzner. Images bygges i Actions til `linux/amd64` (se `docs/PLAN.md`, Deployment).
- **Dag 2:** OrbStack startes, og `DOCKER_CONTEXT=orbstack` sættes i projektets scripts. Den globale context ændres ikke.
- **Dag 3:** Expo web-buildet kan ikke bruge `expo-secure-store` (ADR-005), så elev-appen på web skal have en anden token-lagring.
- Lille fejl i `scripts/check-env.sh`: den viser en tom linje for nvm i stedet for "NOT INSTALLED".

- Det præcise navn på Campus Køreskole-domænet uden æ/ø/å (noteres i ADR-009). Behøves først Dag 2.
- Hetzner CX23: aktuel pris og opsætning gennemgås med udvikleren før bestilling (Dag 2).
- Eksamensdato og afleveringsfrist.
- Refresh tokens i MVP? Token-lagring på web (httpOnly-cookie eller header)? Besluttes Dag 3.
- Bookingregler fra den rigtige køreskole (aflysningsfrist, maks. aktive bookinger).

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

Udvikleren gennemgår `docs/ENVIRONMENT.md`, arkitekturen og de åbne punkter. Derefter **Dag 1**: issues og milestones
på GitHub, monorepo-skelet (apps/api, apps/web, apps/mobile, packages/shared), lint/format/typecheck, CI med lint og test,
ARCHITECTURE.md med C4 samt ADR'er for Next.js, Expo Router og TanStack Query. Fra Dag 1 går alt via branch og PR.
