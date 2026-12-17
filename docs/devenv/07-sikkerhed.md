# 07 – Sikkerhed: risici og foranstaltninger

Vurderingen er kvalitativ (lav/mellem/høj) og gælder demo og produktion med syntetiske data. Foranstaltningerne er dem,
der faktisk findes i koden og på serveren; kontrollerne, der køres, står i `docs/SECURITY.md`.

| # | Risiko | Sandsynlighed | Konsekvens | Foranstaltning i projektet | Rest-risiko / mangel |
| --- | --- | --- | --- | --- | --- |
| R1 | Uautoriseret adgang til andres data (en elev ser en anden elevs bookinger) | Mellem | Høj | Globale guards (`JwtAuthGuard`, `RolesGuard`), `@Roles()`, ejerskabstjek i services; testet (403/404) | Lav |
| R2 | Gætning af passwords mod login | Mellem | Mellem | bcrypt cost 12; samme svar for ukendt e-mail og forkert password | **Ingen rate limiting** på login (kendt, `SECURITY.md`) |
| R3 | Stjålet token | Lav | Mellem | JWT gyldig i 60 min; HTTPS med HSTS; mobil: SecureStore, web-build: sessionStorage | XSS i web-buildet kunne læse tokenet i op til 60 min (accepteret i ADR-017) |
| R4 | SQL injection | Lav | Høj | TypeORM-parametre og `$1`-parametre; DTO-validering (class-validator, whitelist) | Lav |
| R5 | Kompromitteret API kan ødelægge data | Lav | Høj | App-login `campus_app` uden `DELETE` og DDL, timeouts; separat migrator- og readonly-login (ADR-028); testet i `privileges.e2e-spec.ts` | Lav |
| R6 | Databasen eksponeret på internettet | Lav | Høj | Ingen databaseporte ud af Docker; UFW + Hetzner Cloud Firewall (kun 22/80/443); DataGrip via SSH-tunnel; tjekket af `verify-production.sh` | Lav |
| R7 | Server overtages via SSH | Lav | Høj | Kun nøgle-login, root-login slået fra, `deploy`-bruger, `unattended-upgrades` (ADR-023) | Ingen fail2ban (fravalgt: nøgle-login er nok) |
| R8 | Hemmeligheder i Git | Mellem | Høj | Kun `.env.example`; `.gitignore`; scanning af hele historikken 8.12; GitHub Secrets til deploy | Demo-passwordet står bevidst i README (F13); kun demo, roteres efter eksamen |
| R9 | Demoen påvirker produktionen | Lav | Høj | Eget Compose-projekt, database, logins og JWT-hemmelighed; `preflight` afviser genbrug af produktionens hemmeligheder | Fælles server og Caddy |
| R10 | Sårbare afhængigheder | Mellem | Mellem | `npm audit --omit=dev --audit-level=high` i `verify-db-exam.sh`; vurdering i `SECURITY.md` | Kører ikke i CI |
| R11 | Datatab ved fejlslagen migration eller servernedbrud | Lav | Høj | `pg_dump` før hver migration; daglig backup og ugentlig gendannelsestest (cron); kopi på udviklerens Mac | Første automatiske gendannelsestest ikke kontrolleret |
| R12 | Persondata sendt til en AI-tjeneste | Lav | Mellem | AI slået fra på serveren (`AI_PROVIDER=disabled`, håndhævet af `preflight`); prompten indeholder ingen persondata (unit-test) | Lav |
| R13 | Dobbeltbooking ved samtidige requests (integritet) | Mellem | Mellem | Transaktion med låse, partial unique index, EXCLUDE-constraint; testet med parallelle requests | Lav |
| R14 | Manglende sporbarhed af handlinger | Mellem | Lav | Tidsstempler og `evaluated_by`/`requested_by` | **Ingen audit-log** (kendt mangel) |

**Til rapporten:** de vigtigste begrundelser er forsvar i lag (API, database, netværk, server), mindste rettigheder i
databasen og isolation af demoen. De ærlige mangler er rate limiting, audit-log og `npm audit` i CI.
