# PROJECT_STATUS

_Sidst opdateret: 2026-11-25 (Dag 0, opsætning)_

## Overblik

| Dag | Fokus | Status |
| --- | --- | --- |
| 0 | Analyse, beslutninger, projektmappe | I gang |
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
- Claude Code installeret på udviklerens Mac og startet i projektmappen.

## I gang

- Bootstrap via Claude Code: miljøtjek, `git init`, privat GitHub-repo. Se `docs/BOOTSTRAP.md`.

## Mangler / åbne punkter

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

Ingen server endnu. Accepteret som udgangspunkt: Hetzner CX23 (2 vCPU, 4 GB, Ubuntu 24.04). Bestilles af udvikleren Dag 2
efter fælles gennemgang. DNS: tre nye A/AAAA-records hos Simply.com; eksisterende hjemmeside og e-mail røres ikke.

## Hvad udvikleren har lært

- Eksamen bedømmer forståelse, struktur og kodedesign – ikke produktet.

## Hvad udvikleren endnu ikke forstår / skal øve

- (udfyldes løbende)

## Næste konkrete opgave

Kør `docs/BOOTSTRAP.md` i Claude Code: miljøtjek → Git → privat GitHub-repo. Derefter Dag 1.
