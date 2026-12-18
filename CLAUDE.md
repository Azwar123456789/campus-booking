# CLAUDE.md

Instruktioner til AI-kodeassistenter i dette repo. Den fælles udviklingsguide, som også gælder her, er
[`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md): arbejdsgang, regler, kodekonventioner og kommandoer.

## Faste projektregler

**Git og dokumentation**
- Korte, professionelle commitbeskeder (Conventional Commits på engelsk).
- Ingen `Co-Authored-By`-linje, `Claude-Session`-link eller "Generated with"-tekst i commits og PR'er. Det er også sat i
  `.claude/settings.json` (`attribution`). AI-assistancen dokumenteres i stedet i `docs/AI_COLLABORATION.md`.
- Eksisterende Git-historik, commits og tags ændres aldrig. Ingen force push, ingen `rebase` af delte branches.

**Samarbejde og forklaring**
- Forklar tekniske beslutninger på forståeligt dansk: hvad der ændres, hvorfor, og hvordan det virker.
- Udvikleren tager de tekniske beslutninger. Læg valg og alternativer frem i stedet for at vælge stiltiende, og giv
  udvikleren mulighed for selv at afprøve funktionaliteten.
- Undgå unødvendig kompleksitet og overengineering. Prioritér eksamenskrav, stabilitet, sikkerhed og udviklerens forståelse.
- Log i `docs/AI_COLLABORATION.md`, hvad udvikleren selv har gjort, og hvad AI har assisteret med.

**Beskyttelse af Databaser 2**
- Den færdige Databaser 2-version bevares: `main` og tagget `synopsis-2026-12-10` (sættes ved aflevering) må ikke
  ændres af Full-stack-arbejdet.
- Full-stack med AI udvikles på en separat branch (`feat/fullstack-ai`, oprettet fra `main`), med feature branches herfra og
  PR'er mod `feat/fullstack-ai`.
- Produktionsmiljøet på Hetzner ændres kun med udviklerens udtrykkelige godkendelse, også ved deploy, `.env`, cron og
  databaser.

## Ved start

1. Læs `PROJECT_STATUS.md` og de relevante ADR'er i `docs/DECISIONS.md`.
2. Kør `git status` og `git log --oneline -15`, og nævn ucommittede ændringer for udvikleren.
3. Opsummér status kort og foreslå den næste konkrete opgave.

## Under arbejdet

- Følg `docs/DEVELOPMENT.md` og reglerne ovenfor. Spørg før destruktive handlinger.
- Skriv præcist, hvad der er verificeret, og hvad der ikke er.

## Ved afslutning

- Opdatér `PROJECT_STATUS.md` (hvad er ændret, hvad er verificeret, næste opgave) og nye beslutninger i `docs/DECISIONS.md`.
- Log opgaven i `docs/AI_COLLABORATION.md` med fordelingen mellem udvikleren og AI.
