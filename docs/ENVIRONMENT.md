# ENVIRONMENT – udviklingsmiljø

_Målt 2026-11-25 med `bash scripts/check-env.sh` (ændrer intet) plus `docker context ls`. Opdateret samme dag med
udviklerens beslutninger og installation af `gh`. Ingen secrets eller nøgleindhold._

## Beslutninger (udvikleren, 2026-11-25)

| Emne | Beslutning |
| --- | --- |
| Node | Node 24 (LTS) og npm 11 genbruges. `.nvmrc` = `24`. Den globale Node-version ændres ikke. |
| Docker | OrbStack er Docker-motoren. Projektet bruger en **projektspecifik** context (`DOCKER_CONTEXT=orbstack`) og ændrer ikke den globale context. Docker og Compose testes Dag 2. |
| Xcode | Installeres ikke. Mobil afprøves med Expo Go på iPhone, web-build og Android APK (ADR-010). |
| GitHub CLI | `gh` er installeret med Homebrew. Udvikleren loggede selv ind med sin eksisterende konto via HTTPS (gennemført 2026-11-25). |
| Claude Code | Installeret af udvikleren (2.1.332) og bruges i projektmappen. |

## Resultat

| Værktøj | Version / fund | Status |
| --- | --- | --- |
| macOS | 15.7.3, Apple M1 (arm64) | ✅ |
| Fri diskplads | 18 GiB | ⚠️ lav, så ingen Xcode |
| Shell | zsh | ✅ |
| Homebrew | 7.0.4 | ✅ |
| nvm / fnm / volta / asdf | ikke installeret | ✅ ikke nødvendigt |
| Node | v24.13.0 | ✅ aktiv LTS |
| npm / npx | 11.6.2 | ✅ |
| pnpm / yarn | ikke installeret | ✅ ikke nødvendigt (npm workspaces, ADR-002) |
| Globale npm-pakker | `@nestjs/cli@11.0.24`, `typescript@5.9.3`, `corepack` | ℹ️ projektet bruger lokale versioner via `npx` |
| git | 2.39.5 (Apple Git) | ✅ |
| git user.name / user.email | sat | ✅ |
| git init.defaultBranch | ikke sat | ✅ vi bruger `git init -b main` |
| GitHub CLI (`gh`) | 2.105.0 (installeret 2026-11-25 via `brew install gh`) | ✅ logget ind som `Azwar123456789` (HTTPS) |
| SSH-nøgle | `id_ed25519.pub` findes | ✅ (bruges til Hetzner Dag 2) |
| Docker CLI | 29.8.2 | ✅ |
| Docker Compose | v2.39.1 | ✅ klient; testes mod daemon Dag 2 |
| Docker daemon | OrbStack kører (29.8.2, aarch64) | ✅ verificeret 2026-11-26 |
| Docker-context | global: `orbstack` (sat af OrbStack, beholdt af udvikleren); projektet: `orbstack` via `DOCKER_CONTEXT` | ✅ besluttet |
| OrbStack | 2.2.5 | ✅ installeret |
| Docker Desktop | installeret | ℹ️ bruges ikke af projektet |
| Port 5432 | fri | ✅ |
| psql | ikke installeret | ✅ ikke nødvendigt (`docker compose exec` / DataGrip) |
| DataGrip | installeret | ✅ |
| VS Code CLI (`code`) | ikke i PATH | ℹ️ valgfrit |
| Claude Code (`claude`) | 2.1.332 i `~/.local/bin` | ✅ (se note) |
| Xcode | ikke installeret (kun Command Line Tools) | ✅ fravalgt |
| watchman / eas-cli / cocoapods | ikke installeret | ✅ ikke nødvendigt nu (`eas-cli` via `npx` Dag 6) |

## Noter

- **Claude Code "ikke fundet" i det første tjek:** `claude` ligger i `~/.local/bin`, som tilføjes PATH i `~/.zshrc`.
  Linjen blev tilføjet kl. 22:57, efter at Claude desktop-appen havde indlæst sit shell-miljø. Agentens shell har
  derfor en ældre PATH. En ny interaktiv zsh finder `claude` 2.1.332. Installationen er i orden, og der skal ikke
  ændres noget. En genstart af desktop-appen giver agentens shell den nye PATH.
- **OrbStack ændrede den globale context (2026-11-26):** Da OrbStack blev startet første gang, satte den selv
  `currentContext` til `orbstack` i `~/.docker/config.json` (før: `desktop-linux`). Projektets scripts er upåvirkede,
  fordi de altid sætter `DOCKER_CONTEXT=orbstack`. _Beslutning 2026-11-26:_ Udvikleren beholder `orbstack` som global context. Projektets scripts sætter fortsat
  `DOCKER_CONTEXT=orbstack`, så projektet ikke afhænger af den globale indstilling.
- **OrbStack og mappen Dokumenter:** Ved første start hang Postgres-containeren i et par minutter ved læsning af
  bind mountet fra `~/Documents`. Sandsynligvis ventede macOS på, at OrbStack fik adgang til mappen. Bagefter startede
  den normalt.
- **Projektspecifik Docker-context:** `DOCKER_CONTEXT=orbstack` sættes i projektets scripts (fx npm-scripts til
  `docker compose`), når Compose-filen oprettes Dag 2. `docker context use` (globalt) bruges ikke.
- **CPU-arkitektur:** Mac'en er ARM64 (Apple M1), mens Hetzner CPX22 er AMD64 (x86). Det er et deployment-emne,
  som håndteres i `docs/PLAN.md` (Deployment) senest Dag 2.
- `brew install gh` kørte automatisk `brew cleanup`, som slettede gamle download-caches i `~/Library/Caches/Homebrew`.
  Det rører ikke installerede programmer.
- `scripts/check-env.sh` viser en tom linje for nvm, når nvm ikke er installeret (i stedet for "NOT INSTALLED"). Det er en lille fejl i scriptet.
- Expo Go understøtter kun den nyeste Expo SDK, så projektets SDK skal matche Expo Go i App Store (Dag 6).
