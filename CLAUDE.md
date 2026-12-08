# CLAUDE.md

Instruktioner til AI-kodeassistenter i dette repo. Den fælles udviklingsguide, som også gælder her, er
[`docs/DEVELOPMENT.md`](docs/DEVELOPMENT.md): arbejdsgang, regler, kodekonventioner og kommandoer.

## Ved start

1. Læs `PROJECT_STATUS.md` og de relevante ADR'er i `docs/DECISIONS.md`.
2. Kør `git status` og `git log --oneline -15`, og nævn ucommittede ændringer for udvikleren.
3. Opsummér status kort og foreslå den næste konkrete opgave fra `PROJECT_STATUS.md` eller `docs/PRODUCT_REQUIREMENTS.md`.

## Under arbejdet

- Følg `docs/DEVELOPMENT.md`. Spørg udvikleren før destruktive handlinger og alt på produktionsserveren.
- Udvikleren skal kunne forklare og forsvare koden: forklar efter større ændringer hvad, hvorfor, alternativer og hvordan
  det er testet, med henvisning til filer.
- Skriv præcist, hvad der er verificeret, og hvad der ikke er.

## Ved afslutning

- Opdatér `PROJECT_STATUS.md` (hvad er ændret, hvad er verificeret, næste opgave) og nye beslutninger i `docs/DECISIONS.md`.
- Log større opgaver i `docs/AI_COLLABORATION.md`.
- Commits med AI-bidrag får linjen `Co-Authored-By` for den anvendte model.
