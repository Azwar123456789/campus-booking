#!/usr/bin/env bash
# Runs ON the server, called by .github/workflows/deploy.yml over SSH (ADR-024, ADR-034).
# backup → pull → roles → migrations → start. Every step stops the deploy if it fails.
set -euo pipefail
cd /opt/campus-booking
set -a; source .env; set +a
DC="docker compose -f docker-compose.prod.yml --env-file .env"
PROFILES=${DEPLOY_PROFILES:-}   # e.g. "--profile nosql"

$DC $PROFILES up -d --wait db ${PROFILES:+mongo neo4j}
# 1. Backup before any migration: a failed migration can be restored (ADR-022).
if $DC exec -T db psql -U "$DATABASE_ADMIN_USER" -d "$DATABASE_NAME" -Atc "SELECT to_regclass('public.users')" | grep -q users; then
  BACKUP_WORKDIR=/opt/campus-booking COMPOSE_FILE=docker-compose.prod.yml BACKUP_DIR=/opt/campus-booking/backups bash ./db-backup.sh
fi
# 2. New image.
$DC pull api
# 3. Roles and privileges (admin), then migrations (schema owner). Same image, one-off containers.
$DC run --rm --no-deps -e DATABASE_ADMIN_USER -e DATABASE_ADMIN_PASSWORD -e DATABASE_MIGRATOR_USER \
  -e DATABASE_MIGRATOR_PASSWORD -e DATABASE_READONLY_USER -e DATABASE_READONLY_PASSWORD \
  api node apps/api/dist/database/roles.js
$DC run --rm --no-deps -e DATABASE_MIGRATOR_USER -e DATABASE_MIGRATOR_PASSWORD \
  api node node_modules/typeorm/cli.js migration:run -d apps/api/dist/database/data-source.js
$DC run --rm --no-deps -e DATABASE_ADMIN_USER -e DATABASE_ADMIN_PASSWORD -e DATABASE_MIGRATOR_USER \
  -e DATABASE_MIGRATOR_PASSWORD -e DATABASE_READONLY_USER -e DATABASE_READONLY_PASSWORD \
  api node apps/api/dist/database/roles.js
# 4. Start the new version; Caddy waits for the API's health check.
$DC $PROFILES up -d --wait
$DC ps
