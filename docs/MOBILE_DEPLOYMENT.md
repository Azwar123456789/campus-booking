# MOBILE_DEPLOYMENT – plan for udrulning af mobilappen og et isoleret demomiljø

**Status:** filerne er forberedt i repoet (10.12), intet er udrullet. Hvert trin, der ændrer serveren, DNS eller opretter konti,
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
| `.github/workflows/demo-images.yml` | Bygger API-, web- og app-images med tagget `demo-<commit>` og `demo`, kun ved manuel start. Aldrig `latest` og intet deploy-job, så produktionen ikke berøres |
| `apps/mobile/Dockerfile` (+ `.dockerignore`) | `expo export --platform web` med API-adressen bagt ind, serveret af en lille Caddy (`infra/demo/app.Caddyfile`, alle stier → `index.html`) |
| `infra/docker-compose.demo.yml` | Compose-projektet `campus-demo`: `demo-db`, `demo-api`, `demo-web`, `demo-app`; ingen åbne porte; netværket `campus-demo-edge` |
| `infra/demo.env.example`, `infra/demo-api.env.example` | Demoens egne passwords, JWT-hemmelighed og `SEED_DEMO_PASSWORD` |
| `infra/Caddyfile.demo`, `infra/Caddyfile.with-demo`, `infra/docker-compose.prod-with-demo.yml` | Produktionens Caddy med demosites. Produktionens egen `Caddyfile` er uændret; overstyringen bruges kun, mens demoen kører |
| `infra/server/06-demo.sh` | `up` (roller, migrations, seed, start), `caddy` (Caddy med demosites), `down` (Caddy tilbage, demo stoppet) |
| `apps/mobile/eas.json`, `app.json` (`android.package`) | APK-profilen `preview` med demo-API'ets adresse |

## Trin og godkendelser

| # | Trin | Hvem | Godkendelse |
| --- | --- | --- | --- |
| 1 | Filerne ovenfor (gjort 10.12) | AI | – |
| 2 | DNS: A-poster for `demo.booking` og `app.demo.booking` til serverens IP hos Simply.com | Udvikler | **Ja** |
| 3 | Push `feat/fullstack-ai`, start workflowet "Demo images" på GitHub, notér `DEMO_TAG` | Udvikler | **Ja** |
| 4 | På serveren: `/opt/campus-demo` med compose-fil og udfyldte env-filer; demo-filerne til Caddy ved siden af produktionens | Udvikler | **Ja** |
| 5 | `06-demo.sh up`, derefter `06-demo.sh caddy` | Udvikler | **Ja** (serverændring) |
| 6 | Afprøv fra en anden enhed: portal, app i browseren, login for alle tre roller | Udvikler + AI | – |
| 7 | APK: `eas build -p android --profile preview` (gratis Expo-konto) og link på app-siden eller i README | Udvikler | **Ja** (konto) |
| 8 | README: adresser og demokonti (`admin@example.com`, `anna.kjaer@example.com`, `emma.hansen@example.com` med `SEED_DEMO_PASSWORD`) | AI + udvikler | – |
| 9 | Efter eksamen: `06-demo.sh down` | Udvikler | – |

Ikke afprøvet endnu (kræver Docker, GitHub Actions og serveren): images, Caddy-konfigurationen og scriptet. Trin 3 og
5 er den første reelle test, og `06-demo.sh down` gør produktionens Caddy normal igen.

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
- Repoet er privat: eksaminator og censor skal inviteres på GitHub for at læse README og koden.
