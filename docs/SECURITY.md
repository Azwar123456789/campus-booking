# SECURITY – sikkerhedsnoter

Udbygges Dag 3 (auth) og Dag 9 (OWASP-tjek). Beslutninger om tokens, cookies og CSRF står i ADR-017.

## Afhængigheder (`npm audit`, 2026-11-25)

21 fund, alle **moderate**. Ingen high eller critical. De stammer fra to advisories i transitive pakker:

| Advisory | Pakke | Kommer via | Hvor den kører |
| --- | --- | --- | --- |
| [GHSA-3g3m-2fjr-6pw4](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4): AbortSignal-timeout ignoreres i filsøgning | `glob` 9-14 | `@nestjs/cli`, Jest 30 (coverage) | Kun udvikling og CI |
| [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249): DoS via mønstre (globparts) | `minimatch` 7-11 | Jest 30, `@nestjs/cli`, `expo` → `@expo/fingerprint` | Udvikling, CI og mobilens build-værktøj |

**Produktionsrisiko:**
- `npm audit --omit=dev` giver **0 fund for `api`, `web` og `shared`**. Det, der kører på serveren, er ikke berørt.
- De 3 fund i mobilens produktionstræ ligger i `@expo/fingerprint`, et build- og CLI-værktøj, der ikke bundtes ind i appen.
  Elev-appens web-build er statiske filer uden Node-runtime.
- Begge sårbarheder kræver, at en angriber styrer glob-mønstrene. Mønstrene kommer kun fra vores egen konfiguration.

**Vurdering:** Ingen produktionsrisiko nu. `npm audit fix --force` bruges ikke, fordi dens "rettelser" er nedgraderinger
(Jest 29, Expo SDK 52, `@nestjs/cli` 12), som ville bryde ADR-003 og ADR-013.

**Opfølgning:** Tjek igen Dag 9 og ved hver opdatering af Jest, Expo eller `@nestjs/cli`. Forslag til Dag 2: et CI-trin med
`npm audit --omit=dev --audit-level=high` og Docker-images, der kun installerer produktionsafhængigheder (`npm ci --omit=dev`).
