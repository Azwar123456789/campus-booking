# DEPLOYMENT – produktion på Hetzner

Produktionsmiljøet (projektbeskrivelsen: "cloud deployment of the whole system") kører API, PostgreSQL og evt. MongoDB og Neo4j
med Docker Compose på én Hetzner CX23 (ADR-008, ADR-026). HTTPS kommer fra Caddy (ADR-034). Images bygges i GitHub Actions.

```
Internet ─443─> Caddy (Let's Encrypt) ─> api:3000 ─┬─> db:5432 (Postgres 18)
                                                    ├─> mongo:27017 (profil nosql)
                                                    └─> neo4j:7687  (profil nosql)
Kun 22, 80 og 443 er åbne (UFW). Databaserne har ingen porte uden for Docker-netværket.
```

## Engangsopsætning (udvikleren, ca. 30 min)

1. **Server:** Hetzner CX23, Ubuntu 24.04, din `id_ed25519.pub`, IPv4 + IPv6 (ADR-026).
2. **DNS hos Simply.com:** A- og AAAA-record for `api.booking.<domæne>` til serverens IP. Intet andet ændres (ADR-009).
3. **Server-hærdning og Docker** (som root, første gang):
   ```bash
   adduser --disabled-password deploy && usermod -aG docker deploy   # efter Docker er installeret
   apt update && apt -y upgrade && apt -y install ufw unattended-upgrades
   curl -fsSL https://get.docker.com | sh
   ufw default deny incoming && ufw allow 22 && ufw allow 80 && ufw allow 443 && ufw enable
   mkdir -p /opt/campus-booking/mongo /opt/campus-booking/backups && chown -R deploy /opt/campus-booking
   ```
   Læg en separat deploy-nøgle (ed25519) i `/home/deploy/.ssh/authorized_keys` (ADR-024). Slå password-login fra i `sshd_config`.
4. **Hemmeligheder på serveren** (`chmod 600`): `/opt/campus-booking/.env` fra `infra/server.env.example` og
   `/opt/campus-booking/api.env` fra `infra/api.env.example`. Generér værdier med `openssl rand -hex 24`.
   API-containeren får kun `api.env`. Admin- og migrator-passwords ligger aldrig i den kørende API.
5. **GitHub Secrets** (Settings → Secrets → Actions): `DEPLOY_HOST`, `DEPLOY_USER` (`deploy`), `DEPLOY_SSH_KEY`
   (privat deploy-nøgle), `DEPLOY_KNOWN_HOSTS` (`ssh-keyscan <ip>`), `API_DOMAIN`.
6. **Første deploy:** Actions → Deploy → Run workflow. Derefter demodata én gang:
   ```bash
   cd /opt/campus-booking && set -a && source .env && set +a
   docker compose -f docker-compose.prod.yml run --rm --no-deps -e DATABASE_MIGRATOR_USER -e DATABASE_MIGRATOR_PASSWORD \
     -e SEED_DEMO_PASSWORD api node apps/api/dist/database/seed.js
   ```
7. **Tjek:** `curl https://api.booking.<domæne>/api/health` → `{"status":"ok","database":"up"}`.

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
CX23-serveren, og her skal roller, backup og netværk konfigureres og forstås. Konsekvensen er, at vi selv står for
opdateringer (`unattended-upgrades`, nye images), backup og overvågning. Med flere kunder ville en managed database med
automatisk backup, point-in-time recovery og failover være det rigtige valg.
