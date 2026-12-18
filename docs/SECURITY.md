# SECURITY – sikkerhedsnoter

Opdateret 2026-12-17. Beslutninger om tokens, cookies og CSRF står i ADR-017; serverhærdning i ADR-023; databaselogins i
ADR-028. Afsnittene nedenfor er dateret, så det fremgår, hvornår hvert tjek er lavet.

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
| Backups + testet gendannelse | ◐ | Daglig `pg_dump` og ugentlig gendannelsestest (`DEPLOYMENT.md`); manuel gendannelse OK 8.12, første automatiske gendannelsestest ikke kontrolleret |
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

`verify-db-exam.sh` (trinnet `audit`) fejler på high/critical i produktionsafhængigheder (`npm audit --omit=dev --audit-level=high`). GitHub CI kører **ikke** `npm audit` (rettet 17.12; tidligere stod der fejlagtigt, at CI gjorde det).


## Demo-adgangskode (2026-12-08)

Demo-adgangskoden har været synlig på et skærmbillede og skiftes før eksamen. Alle demobrugere har samme bcrypt-hash
(seed'en hasher én gang). `apps/api/src/database/rotate-demo-password.ts` opdaterer **kun** `password_hash` for
`…@example.com` i én `UPDATE` (én transaktion), som migrator-login, og rører ingen andre data. Det nye password læses fra
`SEED_DEMO_PASSWORD`, det gamle fra `DEMO_PASSWORD_OLD`; scriptet bekræfter med `bcrypt.compare`, at det nye virker og det
gamle afvises, og udskriver aldrig et password. `verify-production.sh` prøver også det gamle password mod produktionen,
når `DEMO_PASSWORD_OLD` er sat, og forventer 401. Fremgangsmåden står i `DEPLOYMENT.md`, afsnit *Skift demo-adgangskode*.

Begrænsning: et JWT udstedt før skiftet er gyldigt, til det udløber (højst 60 minutter, ADR-017). Ved releasen 8.12 blev
`JWT_SECRET` derfor også skiftet; efter deployet blev et token fra før deployet afvist (401), og en skrivebeskyttet
sammenligning af SHA-256 viste, at containeren bruger den nye værdi (MATCH).

**Udført 2026-12-08:** produktionen fik det nye password før deployet, så den nye portal aldrig accepterede det gamle.
Kontrol: gammelt password 401, nyt 200, og `verify-production.sh` bekræftede afvisningen af det gamle.

## Secrets i Git (kontrolleret 2026-12-08)

- Sporede filer: kun `.env.example` matcher `.env*`; ingen `*.pem`, `*.key`, SSH-nøgler, `keyfile`, `backups/` eller dumps.
- Hele historikken (alle commits): samme resultat. Søgning efter private nøgler, GitHub-tokens og forbindelsesstrenge med
  password gav kun pladsholdere (`$3`, `change-me`).
- `.gitignore` udelukker `.env`, `.env.*`, `*.key`, `backups/` og `.verify/` (logs).

## Den offentlige demo

Portalen og API'et er offentligt tilgængelige, men indeholder kun fiktive data. Allerede på plads: HTTPS med HSTS,
databaserne har ingen åbne porte, app-loginet har ingen DELETE-ret, AI er slået fra, seed-nulstilling afvises på serveren,
login svarer ens for ukendt e-mail og forkert password, og bcrypt (cost 12) gør gætteri langsomt.

Ikke på plads: rate limiting på login. Muligheder, hvis demoen skal beskyttes yderligere før eksamen (kræver ejerens
beslutning, ingen er implementeret):

1. **Basic auth i Caddy** foran `booking.campuskoreskole.dk` (indbygget, ingen ny afhængighed). Simpelt, men API-domænet er
   stadig åbent.
2. **`@nestjs/throttler`** på `POST /auth/login` (ny afhængighed, ADR kræves). Beskytter API'et direkte.
3. **Deaktivere demoskrivning** efter eksamen eller lukke serveren, når de 14 dage er gået (ADR-026).

Anbefaling til eksamen: skift passwordet, og vælg evt. 1. Efter eksamen: 2 som del af P1, før rigtige elever kommer på.


## Sikkerhedskontroller, der faktisk køres (kontrolleret 2026-12-17)

| Kontrol | Hvor den kører | Hvad den beviser |
| --- | --- | --- |
| `auth.e2e-spec.ts` | `npm run check` og GitHub CI (hver PR) | 401 uden token og med manipuleret token, 400 ved ugyldigt input, ingen password-hash i svar (forkert login-portal afvises: `evaluations.e2e-spec.ts`, "booking portal") |
| `privileges.e2e-spec.ts` | `npm run check` og CI efter `npm run db:roles` | App-loginet kan ikke køre `DELETE` eller DDL; readonly kan kun læse |
| `staff-tools.e2e-spec.ts`, `bookings.e2e-spec.ts`, `evaluations.e2e-spec.ts` | `npm run check` og CI | Rollekontrol og ejerskab: elever ser ikke andres data, kørelærere kun egne lektioner (403/404) |
| `database-constraints.e2e-spec.ts` | `npm run check` og CI | Constraints afviser ugyldige data, også uden om API'et |
| `migration:check` | CI | Skemaet svarer til migrationerne (ingen skjulte skemaændringer) |
| `npm audit --omit=dev --audit-level=high` | Kun `verify-db-exam.sh` (lokalt) | Ingen high/critical i produktionsafhængigheder |
| `verify-production.sh` | Manuelt fra Mac'en | HTTPS, certifikat, lukkede porte 3000/5432/27017/7474/7687, gammelt password afvist |
| `06-demo.sh preflight`, `check` og `verify` | Ved hver demo-udrulning (`demo-deploy.sh`) | Demoen bruger ikke produktionens `JWT_SECRET` eller databasepassword, `AI_PROVIDER=disabled`; demoens login og endpoints; produktionen svarer; TLS og HTTP→HTTPS |

Ikke automatiseret: secrets-scanning (gjort manuelt 8.12, se ovenfor), rate limiting (findes ikke) og audit-log (findes ikke).

## Demo-login i README (F13)

Eksamensbeskrivelsen for Full-stack kræver brugernavne og passwords i README. Derfor står demoens password i README
(besluttet af udvikleren 17.12.2026). Det er sikkert nok, fordi:

- Passwordet blev genereret af `infra/server/06-demo.sh init` kun til demomiljøet og har aldrig været brugt andre steder.
- Demoen har egen database, egne databaselogins og egen `JWT_SECRET` (ADR-038). `06-demo.sh preflight` stopper udrulningen, hvis demoens `JWT_SECRET` eller databasepassword er det samme som produktionens. Et demo-token virker derfor ikke i produktionen.
- Produktionens demobrugere har et andet password (roteret 8.12), som ikke står i repoet.
- Demoen indeholder kun syntetiske data, app-loginet har ingen `DELETE`-ret, og AI er slået fra.
- Repoet er offentligt (krav fra underviseren 18.12.2026), så alle kan se passwordet. Det giver kun adgang til demoens
  syntetiske data; app-loginet kan ikke slette data eller ændre skemaet.

Risiko: passwordet ligger i Git-historikken for altid. Efter eksamen (5.1.2027) roteres det med
`rotate-demo-password.ts`, eller demoen lukkes (`06-demo.sh down`). Begge dele kræver udviklerens godkendelse.

Princippet er derfor: **ingen produktionshemmeligheder i Git**. Demo-passwordet er en bevidst, dokumenteret undtagelse.

## Sikkerhedskontrol før offentliggørelse (2026-12-18)

Underviseren krævede 18.12.2026, at repoet er offentligt. Før det blev gjort, blev hele Git-historikken kontrolleret:
47 refs (alle lokale og remote branches og 9 tags), 147 commits og 947 unikke filversioner.

| Kontrol | Resultat |
| --- | --- |
| Filer i historikken med følsomme navne (`.env`, `*.pem`, `*.key`, SSH-nøgler, dumps, backups, keystores) | Ingen; kun `.env.example`-filer og scriptet `db-backup.sh` |
| Private nøgler (`BEGIN … PRIVATE KEY`) | Ingen |
| GitHub-, AWS-, OpenAI/Anthropic- og Slack-tokens | Ingen |
| JWT'er og bcrypt-hashes | Ingen |
| Forbindelsesstrenge med password | Kun pladsholdere i `.env.example` (`change-me-…`) |
| Tildelte hemmeligheder (`JWT_SECRET`, `*_PASSWORD`, `TOKEN`, `API_KEY`) | Kun pladsholdere og CI's engangsværdier til testdatabasen i `ci.yml` (`ci-only-…`) |
| Test-passwords | `Correct-horse-1` i e2e-tests; kun til den lokale testdatabase |
| Demo-password | Kun i README (bevidst, F13); kun demomiljøet |
| Produktionens passwords og `JWT_SECRET` | Aldrig committet; findes kun i serverens `.env` og GitHub Secrets |
| E-mailadresser | Kun `@example.com` (syntetiske), `info@campuskoreskole.dk` (virksomhedens offentlige adresse), commits med GitHubs noreply-adresse |
| Persondata | Kun syntetiske navne og telefonnumre fra seed og tests; ingen rigtige elever eller kunder |
| Serverens IP-adresse | Står i `DEPLOYMENT.md`; den er i forvejen offentlig via DNS. SSH kun med nøgle, root-login slået fra |

Ikke i Git og derfor ikke offentligt: `.env`-filer, `.verify/`-logs, backups og GHCR-images (private).
