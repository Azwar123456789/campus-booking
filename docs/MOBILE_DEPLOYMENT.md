# MOBILE_DEPLOYMENT – plan for udrulning af mobilappen og et isoleret demomiljø

**Status:** plan, ikke udført. Intet i denne fil er deployet. Hvert trin, der ændrer serveren, DNS eller opretter konti,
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

## Trin og godkendelser

| # | Trin | Hvem | Godkendelse |
| --- | --- | --- | --- |
| 1 | Tilføj `android.package` (fx `dk.campuskoreskole.booking`) og `EXPO_PUBLIC_API_URL` for demo i `apps/mobile` | AI + udvikler | Nej (kode på branchen) |
| 2 | `infra/docker-compose.demo.yml`, Caddy-blokke for de to demodomæner, `demo.env.example` | AI | Nej (filer i repoet) |
| 3 | DNS: A-poster for `demo.booking` og `app.demo.booking` hos Simply.com | Udvikler | **Ja** |
| 4 | Byg og push demo-images til GHCR | Udvikler (workflow) | **Ja** |
| 5 | Start demomiljøet på serveren, kør migrations og seed, opret demokonti | Udvikler | **Ja** (serverændring) |
| 6 | `npx expo export --platform web` og kopiér `dist/` til serverens app-mappe | Udvikler | **Ja** |
| 7 | Byg APK (se nedenfor) og læg filen på app-siden | Udvikler | **Ja** (konto/byg) |
| 8 | README: links og demokonti; verifikation af alle tre adgange fra en anden enhed | AI + udvikler | – |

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
