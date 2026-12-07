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

## Databasesikkerhed (Databaser 2)

Gennemgang efter tjeklisten i *Database Security* (s. 45–46):

| Tjekpunkt | Status | Hvordan |
| --- | --- | --- |
| Parameteriserede queries (ingen SQL injection) | ☑ | TypeORM-binding og `$1`-parametre. node-postgres sender parametriserede queries som ét statement (extended protocol), så `'; DROP TABLE ...` kan ikke køres som et ekstra statement |
| Hash passwords | ☑ | bcrypt, cost 12, salt i hashet. Aldrig kryptering eller klartekst |
| Least privilege, ingen `GRANT ALL` | ☑ | Fire logins (ADR-028), testet i `test/privileges.e2e-spec.ts` |
| Backups + testet gendannelse | ☐ | `scripts/db-backup.sh` (deploy-branch) |
| Kryptering af følsomme data | ◐ | HTTPS til API'et. Databasen forlader ikke Docker-netværket. Ingen kolonner kræver kryptering |
| Multiple statements slået fra | ☑ | Se første række |
| Opdateringer og patches | ◐ | `postgres:18`-image opdateres ved deploy; `npm audit` i SECURITY.md |
| Logning og auditing | ☐ | Kendt mangel; audit-trigger er beskrevet som næste skridt |
| Netværksadgang til databasen | ☑ | Lokalt kun `127.0.0.1`; i produktion ingen port ud af Docker-netværket |

**Trusselsmodel ("Think like an attacker"):** Den mest værdifulde data er elevernes kontaktoplysninger og password-hashes.
Den letteste vej ind er en fejl i API'et. Derfor betyder app-loginnets begrænsninger mest: selv med fuld kontrol over API'et
kan en angriber ikke slette data, ændre skemaet eller nå operativsystemet.

## Afhængigheder (`npm audit`, 2026-12-07)

| Fund | Pakke og vej ind | Vurdering | Handling |
| --- | --- | --- | --- |
| Critical: kommando-/argumentinjektion **på Windows** ([GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m) m.fl.) | `cross-spawn` 7.0.6 via eslint, jest, expo og i produktion via `typeorm` → `glob` → `foreground-child` | Kræver Windows og angriberstyrede argumenter. Serveren kører Linux, og argumenterne er vores egne | Rettet med `npm audit fix` (ingen `--force`, kun versioner inden for de tilladte intervaller) |
| Moderate: `glob` ≤ 14.0.5, `minimatch` 7–11 (DoS ved mønstre, ignore-bypass) | `typeorm` 0.3.31 (produktion), `@expo/fingerprint` (mobilens build-værktøj) | Kræver, at en angriber styrer glob-mønstrene. TypeORM bruger kun vores eget mønster til migrations | Accepteret. Rettelsen kræver TypeORM 1.x (breaking); `npm audit fix --force` bruges ikke. Revurderes ved næste TypeORM-opgradering |

CI og `verify-db-exam.sh` fejler på high/critical i produktionsafhængigheder (`npm audit --omit=dev --audit-level=high`).

