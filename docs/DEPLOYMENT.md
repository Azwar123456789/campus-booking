# DEPLOYMENT – produktion på Hetzner

Produktionsmiljøet (projektbeskrivelsen: "cloud deployment of the whole system") kører API, PostgreSQL og evt. MongoDB og Neo4j
med Docker Compose på én Hetzner CPX22 (ADR-008, ADR-026). HTTPS kommer fra Caddy (ADR-034). Images bygges i GitHub Actions.

```
Internet ─443─> Caddy (Let's Encrypt) ─> api:3000 ─┬─> db:5432 (Postgres 18)
                                                    ├─> mongo:27017 (profil nosql)
                                                    └─> neo4j:7687  (profil nosql)
Kun 22, 80 og 443 er åbne (UFW). Databaserne har ingen porte uden for Docker-netværket.
```

## Engangsopsætning

Server: `Campus-booking-prod`, Hetzner CPX22, Helsinki, `65.108.144.218` / `2a01:4f9:c018:8799::1` (ADR-026).

1. **Hærdning, Docker, deploy-bruger, swap, ufw** (som root, idempotent):
   `ssh root@65.108.144.218 'bash -s' < infra/server/01-bootstrap.sh`
2. **Test deploy-brugeren** i en ny terminal: `ssh deploy@65.108.144.218 docker ps`. Først når det virker:
   `ssh root@65.108.144.218 'bash -s' < infra/server/02-lock-root.sh` (slår root- og password-login fra).
3. **Deploy-nøgle, hemmeligheder på serveren og GitHub Secrets** (fra din Mac):
   `ACME_EMAIL=<din e-mail> bash scripts/setup-deploy.sh`
   Hemmelighederne genereres på serveren og vises aldrig. API-containeren får kun `api.env` (ADR-034).
4. **DNS hos Simply.com** (domæne `campuskoreskole.dk`). Opret kun disse to records; ret ikke andet:

   | Type | Navn (host) | Værdi | TTL |
   | --- | --- | --- | --- |
   | A | `api.booking` | `65.108.144.218` | 3600 |
   | AAAA | `api.booking` | `2a01:4f9:c018:8799::1` | 3600 |

   `api.booking.campuskoreskole.dk` svarer i dag `185.20.205.64` (Simply), sandsynligvis fra en wildcard-record (`*`).
   Lad den stå: de to nye records er mere specifikke og overstyrer den kun for `api.booking`. Opret både A og AAAA; ellers kan
   IPv6-klienter (og Let's Encrypt) stadig ramme Simply via wildcardets AAAA.
   Records på et nyt subdomæne påvirker ikke `campuskoreskole.dk`, `www`, MX (`mx.simply.com`) eller SPF/DKIM. Domænet har
   ingen CAA-record, så Let's Encrypt må udstede certifikatet. `booking.` og `app.booking.` (web og mobil) oprettes først til
   afleveringen 18/12.
5. **Første deploy:** GitHub → Actions → Deploy → Run workflow (eller `gh workflow run deploy.yml`).
6. **Demodata og NoSQL-kopi** (én gang): `ssh deploy@65.108.144.218 'bash /opt/campus-booking/03-first-data.sh'`
7. **Produktionsverifikation** fra Mac'en: `bash scripts/verify-production.sh`. Tjekker DNS (A/AAAA), HTTP → HTTPS,
   Let's Encrypt-certifikat, security headers, at port 3000/5432/27017/7474/7687 er lukkede udefra, login, 401/403,
   at AI er slået fra, samme lektioner og fremskridt fra Postgres, MongoDB og Neo4j, booking + aflysning i alle tre,
   migratorens validering på serveren, backup og ressourceforbrug. Resultat i `.verify/prod-*.log`.

**Resultat 2026-12-07:** trin 1–7 udført; 29/29 API-tjek, migrator 11/11 på 8 s, RAM 1.237/3.814 MiB, disk 12 %, swap 0
(detaljer og den fundne stdin-fejl i `PROJECT_STATUS.md`).

**Bookingportalen (ADR-035)** kører som containeren `web` bag samme Caddy på `WEB_DOMAIN` (standard booking.campuskoreskole.dk).
Kræver A 65.108.144.218 og AAAA 2a01:4f9:c018:8799::1 for `booking` hos Simply (wildcard-recorden peger ellers på Simply).
Indtil da henter Caddy blot ikke certifikat til det navn; API'et påvirkes ikke.

**Status 2026-12-07 (før deploy):** trin 1–4 udført af udvikleren (bootstrap, root-login slået fra og verificeret, deploy-nøgle,
hemmeligheder på serveren, fem GitHub Secrets, DNS A + AAAA verificeret). `ACME_EMAIL` = info@campuskoreskole.dk.

**Serverens `.env` læses aldrig som shell-kode.** Scripts bruger `load_env`, der kun læser `KEY=VALUE`-linjer. `source .env`
ville køre værdier med mellemrum eller `&` (MongoDB-URI'er) som kommandoer; fundet ved gennemgangen før første deploy.
MongoDB og Neo4j styres af Compose' egen `COMPOSE_PROFILES=nosql` (ældre `DEPLOY_PROFILES=--profile nosql` forstås stadig).

**Hetzner Cloud Firewall:** kontrollér i Hetzner Console → Firewalls, at `campus-booking-firewall` står under "Applied to"
med serveren. `ufw` på serveren åbner de samme porte, så serveren er beskyttet, også hvis firewallen ikke er tilknyttet.

**MongoDB og Neo4j i produktion:** kører (`DEPLOY_PROFILES=--profile nosql`), så de tre databaser kan demonstreres live med samme
API. Postgres er den primære database. Viser `stats.sh` hukommelsespres, slås profilen fra, og NoSQL demonstreres lokalt.

## Hvert deploy (automatisk)

`git tag v1.x.y && git push --tags` eller "Run workflow":

1. Image bygges til `linux/amd64` og skubbes til GHCR med commit-SHA og `latest` som tag.
2. Compose-filer og scripts kopieres til serveren; serveren logger ind i GHCR med jobbets kortlivede token.
3. `deploy-on-server.sh`: **backup** (`pg_dump`) → pull → `db:roles` → **migrations** som `campus_migrator` → `db:roles` igen → start.
4. Health check over HTTPS. Fejler et trin, stopper deployet, og den gamle version kører videre.

**Rollback:** sæt `API_TAG` i `/opt/campus-booking/.env` til et tidligere SHA og kør `bash deploy-on-server.sh`. Har en migration
ændret data, gendannes den seneste backup med `pg_restore` (se nedenfor).

## Backup og gendannelse

- `scripts/db-backup.sh`: logisk, "hot" backup med `pg_dump -Fc` fra ét konsistent MVCC-snapshot, så API'et kan køre imens
  (Database Security s. 6–8: full, logical, hot). Køres før hver migration og som cron-job hver nat:
  `0 3 * * * BACKUP_WORKDIR=/opt/campus-booking COMPOSE_FILE=docker-compose.prod.yml BACKUP_DIR=/opt/campus-booking/backups bash /opt/campus-booking/db-backup.sh`
- **Uden for serveren** (ADR-026): kopiér `backups/` med `rsync` til udviklerens Mac eller en Hetzner Storage Box.
- `scripts/db-restore-test.sh`: gendanner den nyeste backup i en midlertidig database og sammenligner antal rækker med den
  levende database. "A backup that was never restored is not a backup" (Database Security s. 8). Køres i `verify-db-exam.sh`.
- Ikke valgt: fysisk backup med `pg_basebackup` + WAL-arkivering (point-in-time recovery). Det er næste skridt, hvis
  tab af op til et døgns data ikke kan accepteres.

## Hvorfor selvhostet og ikke managed (DBaaS)

Introduction-slides nævner managed services. Fravalgt af pris og læring (ADR-008): en managed Postgres koster mere end hele
CPX22-serveren, og her skal roller, backup og netværk konfigureres og forstås. Konsekvensen er, at vi selv står for
opdateringer (`unattended-upgrades`, nye images), backup og overvågning. Med flere kunder ville en managed database med
automatisk backup, point-in-time recovery og failover være det rigtige valg.

## Release: rækkefølge, data og rollback (2026-12-08)

**Data bevares:** databaserne ligger i navngivne volumes (`db-data`, `mongo-data`, `neo4j-data`, `caddy-data`).
`deploy-on-server.sh` kører kun `up -d`, aldrig `down -v`, og et nyt image erstatter kun containeren, ikke volumet.

**Rækkefølge i et deploy:** backup (`pg_dump`, kun hvis tabellerne findes) → pull af `api` og `web` → roller → migrationer
som `campus_migrator` → roller igen → start. TypeORM kører de ventende migrationer i én transaktion, så en fejlet migration
efterlader skemaet uændret, og `set -e` stopper deployet, mens den gamle version kører videre.

Migrationer i denne release (rækkefølge efter tidsstempel, alle afprøvet op og ned mod PostgreSQL):
`TransmissionAndEvaluations1796700000000` (gear, bookinglinks, vurderingsområder med trigger, evalueringer) og
`ProgressCountsLessons1796800000000` (viewet tæller lektioner à 45 min).

**Rollback:**

1. *Kun kode* (fx en fejl i portalen): sæt `API_TAG` i `/opt/campus-booking/.env` til det forrige SHA og kør
   `bash deploy-on-server.sh`. **Virker ikke alene efter denne release**: den gamle API-version opretter køretimer uden gear,
   hvilket `CHK_lessons_transmission_driving_only` afviser.
2. *Kode og skema*: rul migrationerne tilbage med
   `docker compose -f docker-compose.prod.yml --env-file .env run --rm --no-deps -e DATABASE_MIGRATOR_USER -e DATABASE_MIGRATOR_PASSWORD api node node_modules/typeorm/cli.js migration:revert -d apps/api/dist/database/data-source.js`
   (to gange, nyeste først) med det **nye** image, og sæt derefter `API_TAG` tilbage. Evalueringer oprettet efter deploy
   går tabt.
3. *Gendannelse*: den backup, deployet tog lige før migrationerne (`/opt/campus-booking/backups/`), gendannes med
   `pg_restore --clean`. Alt efter backuppen går tabt; MongoDB og Neo4j genopbygges med migratoren.

Med fiktive demodata er 3 den enkleste og sikreste vej. Før deploy: bekræft, at der er plads på disken (`df -h`), og tag
gerne en ekstra backup og kopiér den til Mac'en (`rsync`).

## Skift demo-adgangskode

Passwords tastes skjult, skrives aldrig i en kommando, en log eller Git, og må ikke indeholde `'`. Databasen opdateres
først; `.env` skrives først bagefter, så en fejl aldrig efterlader et password i `.env`, der ikke virker.

**Lokalt:** `bash scripts/rotate-demo-password.sh`
Forventet: `Demo users updated: 164`, `New password accepted: yes`, `Old password rejected: yes`.

**På serveren** (efter deploy af den version, der indeholder scriptet; kræver ejerens godkendelse):
`ssh -t deploy@65.108.144.218 'bash /opt/campus-booking/05-rotate-demo-password.sh'`

**Kontrol bagefter** fra Mac'en (det gamle password skal give 401):

```bash
read -rs -p "Gammelt demo-password: " OLD; echo
DEMO_PASSWORD_OLD="$OLD" bash scripts/verify-production.sh; unset OLD
```

## Resultat af release 2026-12-08

Commit 6bbe7c5, Actions-run 48065134258. Før deploy: backup og gendannelsestest på serveren (OK), demo-adgangskoden skiftet
direkte i databasen (164 brugere, én transaktion, uden at statements kunne logges) og ny `JWT_SECRET` i `api.env`. Deployet
tog sin egen backup før migrationerne (kopieret til Mac'en, SHA-256 kontrolleret) og kørte `TransmissionAndEvaluations` og
`ProgressCountsLessons`. `verify-production.sh`: 30/30, portal, lukkede porte, `SERVER CHECK COMPLETE`, `PRODUCTION VERIFIED`.
Et token udstedt før deployet blev afvist bagefter. Skrivebeskyttet kontrol: SHA-256 af `JWT_SECRET` i `api.env` og i den
kørende container er ens (MATCH); `api.env` ændret 12:54:18 UTC, API-containeren oprettet 13:01:59 UTC.

## Automatisk backup (konfigureret 2026-12-08)

Status: **daglig backup verificeret** – første automatiske kørsel 2026-12-09 03:15 UTC gav
`campus_booking-20261209T031501Z.dump` (236 KB). **Den ugentlige automatiske gendannelsestest er endnu ikke verificeret**
(første kørsel søndag 13.12 kl. 04.00 UTC; kontrollér `tail -5 /opt/campus-booking/backups/cron.log`).

To cron-linjer for brugeren `deploy` (mærket `# campus_booking_backup`, beskyttet mod overlap med `flock`):

| Hvornår | Hvad |
| --- | --- |
| Dagligt kl. 03.15 | `db-backup.sh` med `BACKUP_KEEP_DAYS=14`: `pg_dump -Fc`, dumps ældre end 14 dage slettes |
| Søndag kl. 04.00 | `scripts/db-restore-test.sh`: gendanner den nyeste backup i en midlertidig database og sammenligner rækkeantal |

Manuel kørsel med samme miljø 2026-12-08 17:29 UTC: `campus_booking-20261208T172911Z.dump` (236 KB), `RESTORE TEST OK`
med identiske rækkeantal (users 164/164, lessons 2374/2374, bookings 2133/2133, ai_student_summaries 185/185).

`scripts/db-restore-test.sh` blev kopieret til `/opt/campus-booking/scripts/` 8.12 og opdateres ikke af deploy-workflowet.
En kopi uden for serveren hentes manuelt til Mac'en med `scp`; betalte løsninger (Hetzner Backups, Storage Box) kræver
ejerens godkendelse. MongoDB og Neo4j tages der ikke backup af: de bygges af migratoren ud fra PostgreSQL.
