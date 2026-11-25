# REQUIREMENTS – requirements matrix

Kilde: **E** = eksamensbeskrivelsen "Eksamensprojekt – krav og format", **U** = undervisningsmaterialet, **P** = projektets egne krav.
Status opdateres løbende: ☐ ikke startet · ◐ i gang · ☑ færdig og verificeret.

| # | Krav | Kilde | Bevis i projektet | Dag | Status |
| --- | --- | --- | --- | --- | --- |
| R1 | Web i Next.js, mobil i React Native, backend i Nest.js | E | apps/web, apps/mobile, apps/api | 1-7 | ◐ |
| R2 | Frontends med forskellige roller | E | Web: admin + instructor. Mobil: student | 3-6 | ☐ |
| R3 | Login + oprette/redigere data som andre bruger | E | Lærere opretter tider, elever booker, lærere ser bookinger | 3-6 | ☐ |
| R4 | Database modelleret professionelt | E, U | ER i 3NF, migrations, constraints, seed | 2 | ◐ |
| R5 | Authentication | E, U | bcrypt + JWT | 3 | ☐ |
| R6 | RBAC i backend + ejerskabstjek | P, U | JwtAuthGuard, RolesGuard, @Roles() | 3 | ☐ |
| R7 | REST efter HTTP-principper | U | Ressource-URL'er, statuskoder, DTO-validering | 4 | ☐ |
| R8 | Samtidige bookinger håndteres | P | Transaktion + rækkelås + DB-constraint, test | 4 | ☐ |
| R9 | Flere understøttende libraries, begrundet | E | DECISIONS.md | løbende | ◐ |
| R10 | Professionel struktur og kodedesign | E | Modulær monolit, lag, DI, C4 | alle | ◐ |
| R11 | Deployet uden source code | E | Live web, API, elev-app web-build på HTTPS | 2, 8 | ☐ |
| R12 | Mobil-app kan afprøves af censor | E | Web-build + APK + iPhone-demo | 6, 8 | ☐ |
| R13 | CI/CD og containerisering | U, P | Actions → GHCR → Hetzner | 2, 8 | ☐ |
| R14 | Database ikke offentlig | P | Ingen DB-port ude, SSH-tunnel | 8 | ☐ |
| R15 | README: navn + GitHub-brugernavn | E | README "For eksaminator og censor" | 1 | ☑ |
| R16 | README: formål, live-links, demo-brugere | E | README "For brugere" | 1, 9 | ◐ |
| R17 | README: installation, arkitektur, naming, mappestruktur | E | README "For udviklere" | 1, 9 | ◐ |
| R18 | README: alle endpoints + brugere/roller | E | Endpoint-tabel | 4, 9 | ☐ |
| R19 | README: opsætning af AI-agenter | E | AGENTS.md, CLAUDE.md | 1 | ☑ |
| R20 | Struktureret AI-proces med kvalitetssikring | E | AI_COLLABORATION.md, PR'er, CI | alle | ◐ |
| R21 | Praktiske ændringer i kørende kode til eksamen | E | Træning Dag 10 | 10 | ☐ |
| R22 | Navigere og forklare arkitekturen | E | ARCHITECTURE.md, daglige spørgsmål | alle | ☐ |
| R23 | Git-workflow | U | Issues, branches, PR'er, tags | alle | ◐ |
| R24 | Tests og statisk analyse | U | Jest, Supertest, ESLint, typecheck i CI | 4, 7 | ◐ |
| R25 | Kun fiktive data | P | Seed-script | 2 | ☑ |
| R26 | Realtime (Should) | U | WebSocket gateway | 7 | ☐ |
