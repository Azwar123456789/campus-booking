# MOBILE_DEPLOYMENT – plan for udrulning af mobilappen og et isoleret demomiljø

**Status 16.12:** trin 1–7 udført; demoen er live. Android-APK'en (trin 7 i den gamle plan) er ikke bygget: profilen i `eas.json` findes, men der er ikke kørt et EAS-build. Hvert trin, der ændrer serveren, DNS eller opretter konti,
kræver udviklerens udtrykkelige godkendelse.

## Krav

Eksamensbeskrivelsen kræver, at database, backend, web **og mobil-frontend** er deployet, så en bruger uden
udviklingsværktøjer kan prøve dem, og at README har brugernavne og passwords. Udvikleren har besluttet (9.12):

- Full-stack-versionen køres i et **isoleret demomiljø**, så Databaser 2-versionen (produktionen, `main`) ikke påvirkes.
- Demokonti med passwords må stå i README, når de kun giver adgang til syntetiske data i det isolerede miljø.
- Mobilappen leveres som **web-build** (let adgang) og helst også som **Android-APK** (installerbar app).

## Mål for censor

| Hvad | Hvordan censor får adgang | Kræver |
| --- | --- | --- |
| Webportal (alle roller) | `https://demo.booking.campuskoreskole.dk` | Browser |
| Mobilapp i browseren | `https://app.demo.booking.campuskoreskole.dk` (telefon eller computer; kan lægges på hjemmeskærmen) | Browser |
| Mobilapp som Android-app | Download af `campus-booking.apk` fra app-siden, installation med "ukendte kilder" | Android-telefon |
| Mobilapp på iPhone | Web-buildet i Safari. Til eksamen desuden Expo Go på udviklerens iPhone | – |

En installerbar iPhone-app (TestFlight eller ad hoc) kræver et betalt Apple Developer-medlemskab og er fravalgt.

## Arkitektur for demomiljøet

```mermaid
flowchart TB
  subgraph server[Samme Hetzner-server · eget Compose-projekt campus-demo]
    caddy["Caddy (eksisterende)<br/>nye site-blokke"]
    dweb["demo-web<br/>Next.js, image fra feat/fullstack-ai"]
    dapi["demo-api<br/>NestJS, eget JWT_SECRET"]
    dapp["app-web<br/>statiske filer fra expo export"]
    ddb[("demo-db<br/>PostgreSQL 18, kun syntetiske data")]
  end
  caddy -- demo.booking… --> dweb
  caddy -- "app.demo.booking… /api/*" --> dapi
  caddy -- "app.demo.booking… øvrige stier" --> dapp
  dweb -- /api --> dapi
  dapi --> ddb
```

- **Egen database-container og eget netværk** (`campus-demo`), så demo og produktion ikke deler data, logins,
  JWT-hemmelighed eller volumener. MongoDB og Neo4j er ikke med: Full-stack-delen bruger kun PostgreSQL, og serveren
  sparer hukommelse.
- **Samme origin for app og API:** `app.demo…/api/*` går til demo-API'et, så web-buildet ikke skal bruge CORS
  (`CORS_ORIGINS` sættes ikke). Det native APK kalder samme adresse.
- **Images** bygges fra `feat/fullstack-ai` med eget tag (fx `demo-2026-12-xx`), så produktionens `latest` ikke ændres.
- **Data:** seed med syntetiske data + demokonti (én elev, én kørelærer, én administrator) med passwords, der kun bruges
  her. Kan nulstilles med seed, hvis censor ændrer data.

## Filer i repoet

| Fil | Formål |
| --- | --- |
| `.github/workflows/demo-images.yml` | Bygger API-, web- og app-images, når et tag `demo-*` pushes; image-tagget er git-tagget plus `demo`. Aldrig `latest` og intet deploy-job, så produktionen ikke berøres |
| `apps/mobile/Dockerfile` (+ `.dockerignore`) | `expo export --platform web` med API-adressen bagt ind, serveret af en lille Caddy (`infra/demo/app.Caddyfile`, alle stier → `index.html`) |
| `infra/docker-compose.demo.yml` | Compose-projektet `campus-demo`: `demo-db`, `demo-api`, `demo-web`, `demo-app`; ingen åbne porte; netværket `campus-demo-edge` |
| `infra/demo.env.example`, `infra/demo-api.env.example` | Demoens egne passwords, JWT-hemmelighed og `SEED_DEMO_PASSWORD` |
| `infra/Caddyfile.demo`, `infra/Caddyfile.with-demo`, `infra/docker-compose.prod-with-demo.yml` | Produktionens Caddy med demosites. Produktionens egen `Caddyfile` er uændret; overstyringen bruges kun, mens demoen kører |
| `infra/server/06-demo.sh` | `init` (hemmeligheder), `preflight` (kun læsning), `up` (roller, migrations, seed, start), `caddy` (tjek, kopi og Caddy med demosites), `verify`, `status`, `down` (rollback) |
| `apps/mobile/eas.json`, `app.json` (`android.package`) | APK-profilen `preview` med demo-API'ets adresse |

## Trin og godkendelser

Udvikleren kører alle kommandoer selv fra repoets rod på Mac'en (`S=deploy@65.108.144.218`). Hvert trin, der ændrer
DNS, GitHub-pakker eller serveren, kræver udviklerens godkendelse. Produktionens egne filer (`.env`, `Caddyfile`,
`docker-compose.prod.yml`) og volumener ændres ikke; der tilføjes kun tre nye filer ved siden af dem.

| # | Trin | Kommando | Konsekvens |
| --- | --- | --- | --- |
| 1 | Demo-images | `git tag demo-2026-12-16 && git push origin demo-2026-12-16`, vent på workflowet "Demo images" | Tre images i GHCR med tagget `demo-2026-12-16` og `demo`. `latest` og produktionen røres ikke (deploy reagerer kun på `v*`) |
| 2 | DNS hos Simply.com | A-poster `demo.booking` og `app.demo.booking` → `65.108.144.218`. Kontrol: `dig +short demo.booking.campuskoreskole.dk app.demo.booking.campuskoreskole.dk` | To nye navne; eksisterende poster uændrede |
| 3 | Filer på serveren | `ssh $S 'ls /opt/campus-booking/Caddyfile.demo /opt/campus-booking/Caddyfile.with-demo /opt/campus-booking/docker-compose.prod-with-demo.yml'` (skal svare "No such file"), derefter `scp infra/Caddyfile.demo infra/Caddyfile.with-demo infra/docker-compose.prod-with-demo.yml $S:/opt/campus-booking/` og `ssh $S 'install -d -m 700 ~/campus-demo' && scp infra/docker-compose.demo.yml $S:campus-demo/` | Nye filer; intet overskrives, intet genstartes |
| 4 | Hemmeligheder | `ssh $S 'bash -s -- init demo-2026-12-16' < infra/server/06-demo.sh` | `~/campus-demo/demo.env` og `demo-api.env` (chmod 600) med nye passwords og JWT-hemmelighed. Kun demobrugernes password vises (til README) |
| 5 | Kontrol | `ssh $S 'bash -s -- preflight' < infra/server/06-demo.sh` | Kun læsning: filer, egne hemmeligheder, AI slået fra, DNS, hukommelse, produktionen svarer |
| 6 | Demoen startes | `ssh -t $S 'docker login ghcr.io -u Azwar123456789'` (indsæt et GitHub-token med kun `read:packages`), `ssh $S 'bash -s -- up' < infra/server/06-demo.sh`, `ssh $S 'docker logout ghcr.io'` | Ny Postgres med eget volume, roller, migrationer, syntetiske data, API, portal og app-build. Ingen åbne porte endnu, produktionen uberørt |
| 7 | Caddy (**særskilt godkendelse**) | `ssh $S 'bash -s -- caddy' < infra/server/06-demo.sh` | Tjekker først den samlede konfiguration i en midlertidig container og gemmer en kopi af produktionens Caddy-opsætning. Derefter genskabes **kun** produktionens Caddy-container med demosites: få sekunders afbrydelse af portal og API. Til sidst `verify` |
| 8 | Afprøvning | `ssh $S 'bash -s -- verify' < infra/server/06-demo.sh` og manuel test af de tre roller og appen | Kun læsning |
| 9 | README | Adresser og demobrugernes password | – |

**Samlet kørsel af trin 4–6 fra Mac'en:** `bash scripts/demo-deploy.sh` pusher branchen, laver hemmelighederne (kun første
gang), kører `preflight`, beder om GHCR-tokenet (indtastes direkte i SSH, logges ikke), kører `up` med den interne kontrol
(`check`: rækker i databasen, login for de tre roller, ledige tider, bookinger, fremskridt, portal og app-build) og logger
ud af GHCR igen. Output gemmes i `.verify/` (ignoreres af Git). Caddy (trin 7) er ikke med.

**Verificeret 16.12 (trin 6, `.verify/demo-deploy-20261216T185253.log`):** images `demo-2026-12-16` hentet; egen
database `campus_booking_demo` med roller (`campus_migrator`, `campus_app`, `campus_readonly`), migrationer og seed
(2 administratorer, 12 kørelærere, 150 elever, 1.834 lektioner, 1.694 bookinger). Intern kontrol OK: API-health, login
for elev, kørelærer og administrator, ledige køretimer, bookinger og fremskridt for eleven, portal og app-build (også
direkte links). Serveren havde 2,1 GiB ledig RAM bagefter. Første forsøg stoppede med `ECONNREFUSED`, fordi migrationen
startede, mens Postgres kørte `initdb`; rettet med `up --wait` og et TCP-healthcheck (commit `a6cc198`).

**Trin 7 fra Mac'en:** `bash scripts/demo-caddy.sh` kører `06-demo.sh caddy` (tjek af konfigurationen, kopi af
produktionens Caddy-opsætning, kun Caddy genskabes, automatisk tilbagerulning hvis produktionen ikke svarer, derefter
`verify` med produktion, demo, certifikater, HTTP→HTTPS og ressourcer) og kontrollerer bagefter produktion og demo udefra.
Fejler produktionen udefra, rulles Caddy tilbage med `caddy-off`; demoen fortsætter uden offentlige adresser.

**Verificeret 16.12 (trin 7, `.verify/demo-caddy-20261216T185940.log`):** konfigurationen valideret, kopi af
produktionens Caddy-opsætning i `~/campus-demo/backup-20261216T175951Z`, kun `campus-booking-caddy-1` genskabt.
Produktionens API og portal svarede før og efter. Demoens portal, API (begge adresser), app-build og direkte links svarer
fra serveren og fra udviklerens Mac. Let's Encrypt-certifikater på alle fire domæner (demo til 16.3.2027), HTTP sender
videre til HTTPS. Hukommelse: 2,1 GiB ledig; demoen bruger ca. 155 MiB (API 60, web 46, database 36, app 12).

**Opdateret 16.12 kl. 20.44 til `demo-2026-12-16-v3`** (kørelærerværktøjer, medarbejderlogin i appen, succesdialoger;
`.verify/demo-deploy-20261216T204416.log`): `set-tag` + `up`, samme database, konti og passwords (150 elever, 12
kørelærere, 2 administratorer), Caddy ikke genstartet. Intern kontrol OK, `verify` OK for produktion, demo, certifikater
og HTTP→HTTPS; 2,1 GiB ledig RAM. Første forsøg med `v2` stoppede i CI på `next build` (Suspense om `PortalShell`,
rettet i `dd11690`); demoen kørte uændret videre. Rollback: `DEMO_TAG=demo-2026-12-16 bash scripts/demo-deploy.sh`.

**Opdateret 16.12 kl. 21.53 til `demo-2026-12-16-v5`** (samlet bookingliste for kørsel og teori, kørelærerens fem
mobilfaner, ugentlig gentagelse fjernet; `.verify/demo-deploy-20261216T215304.log`): samme database, konti og passwords
(150 elever, 12 kørelærere, 2 administratorer; 1835 lektioner, 1696 bookinger), Caddy ikke genstartet. Intern kontrol OK
(health, login for elev, kørelærer og admin, ledige tider, bookinger, fremskridt, portal, app og deep link), `verify` OK
for produktion, demo, certifikater og HTTP→HTTPS; 2,0 GiB ledig RAM. `v4` blev aldrig bygget: Docker Hub afviste GitHubs
runnere (429), så CI og demo-images henter nu de officielle images fra AWS-spejlet (`4e203c9`, `80f0450`). Rollback:
`DEMO_TAG=demo-2026-12-16-v3 bash scripts/demo-deploy.sh`.

**Endelig eksamensversion 16.12 kl. 22.53: `demo-2026-12-16-v7`** (`.verify/demo-deploy-20261216T225300.log`): samme
database, konti og passwords, Caddy ikke genstartet; intern kontrol og `verify` OK. V6 forsøgte at rette, at Safaris
værktøjslinje på iPhone dækker bunden af fanernes tekst i app-webbuildet, men gjorde det værre og blev rullet tilbage;
V7 (`5776bf7`) giver bundmenuen ekstra luft på web. Udvikleren testede V7 manuelt 16.12 på desktop, iPhone Safari og
Expo Go og godkendte login og bundmenuen. Rollback: `DEMO_TAG=demo-2026-12-16-v5 bash scripts/demo-deploy.sh`.

**Rollback:** `ssh $S 'bash -s -- down' < infra/server/06-demo.sh` sætter produktionens Caddy tilbage til den normale
konfiguration og stopper demoen. Demoens data bevares (ingen `down -v`), så `up` kan starte den igen. Hvis produktionen
fejler i trin 7's `verify`, køres `down` med det samme.

**Isolation:** eget Compose-projekt (`campus-demo`), egen database-container og eget volume, egne databaselogins og egen
JWT-hemmelighed (`preflight` stopper, hvis de er de samme som produktionens). Demo-containerne er ikke på produktionens
netværk; kun produktionens Caddy kan nå dem via netværket `campus-demo-edge`. Portal og app kalder API'et på deres egen
adresse (`/api`), så der er ingen CORS. AI er slået fra; Ollama installeres ikke på serveren.

**Bemærk:** et senere produktionsdeploy (`v*`-tag) genstarter Caddy uden demosites. Kør så trin 7 igen.

## Android-APK: to muligheder

| | EAS Build (Expos cloud) | Lokalt build på Mac'en |
| --- | --- | --- |
| Kommando | `eas build -p android --profile preview` med `"buildType": "apk"` i `eas.json` | `npx expo prebuild -p android`, derefter Gradle `assembleRelease` |
| Kræver | Gratis Expo-konto (oprettes af udvikleren) | Android Studio / Android SDK og JDK på Mac'en |
| Pris | 0 kr på Free-planen (begrænset antal builds pr. måned, lav prioritet i køen) | 0 kr |
| Fordele | Ingen lokal opsætning, signering klares af EAS | Ingen konto, alt lokalt |
| Ulemper | Ny tredjepartskonto; ventetid i køen | Stor installation; genererer en `android/`-mappe (holdes ude af Git) |

Anbefaling: EAS Build på Free-planen, fordi det kræver mindst opsætning, og prisen er 0 kr. Begge kræver godkendelse.

## Omkostninger

Ingen nye faste udgifter: samme server, gratis TLS-certifikater fra Let's Encrypt, Expo Free-plan eller lokalt build.
Serverens hukommelse skal tjekkes før trin 5 (`free -h`); demomiljøet uden MongoDB og Neo4j er en Postgres, et API og en
Next.js-proces mere.

## Risici

- Hukommelse på CPX22: mål før og efter; stop demomiljøet efter eksamen.
- Demokonti i README: kun syntetiske data og eget miljø, egne passwords, egen JWT-hemmelighed. Ingen rigtige elever.
- Repoet er offentligt (krav fra underviseren 18.12.2026), så README med demo-login kan læses af alle. Derfor står kun
  demomiljøets særskilte password i README; demoen roteres eller lukkes efter eksamen.
