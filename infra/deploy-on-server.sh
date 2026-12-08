#!/usr/bin/env bash
# Runs ON the server, called by .github/workflows/deploy.yml over SSH (ADR-024, ADR-034).
# backup → pull → roles → migrations → start. Every step stops the deploy if it fails.
set -euo pipefail
# Nothing below may read this script's stdin: with `ssh host bash -s < script` (or a heredoc), docker
# compose exec/run would otherwise swallow the rest of the script and it would end silently with exit 0.
exec </dev/null
cd /opt/campus-booking
# Reads KEY=VALUE lines from an env file WITHOUT executing it as shell code: values may contain
# spaces, & or ? (e.g. MongoDB URIs), which `source .env` would run as commands. One pair of
# surrounding quotes is removed, as Docker Compose does. Works in macOS' Bash 3.2.
load_env() {
  local file=${1:-.env} line key value
  [ -f "$file" ] || return 0
  while IFS= read -r line || [ -n "$line" ]; do
    [[ $line =~ ^[[:space:]]*(#|$) ]] && continue
    [[ $line =~ ^([A-Za-z_][A-Za-z0-9_]*)=(.*)$ ]] || continue
    key=${BASH_REMATCH[1]}
    value=${BASH_REMATCH[2]}
    if [[ $value =~ ^\"(.*)\"$ ]] || [[ $value =~ ^\'(.*)\'$ ]]; then value=${BASH_REMATCH[1]}; fi
    export "$key=$value"
  done <"$file"
}
load_env .env
DC="docker compose -f docker-compose.prod.yml --env-file .env"
# MongoDB and Neo4j run when COMPOSE_PROFILES=nosql (Docker Compose's own setting). Older server .env
# files used DEPLOY_PROFILES="--profile nosql"; that is still understood.
if [ -z "${COMPOSE_PROFILES:-}" ] && [[ "${DEPLOY_PROFILES:-}" == *nosql* ]]; then
  export COMPOSE_PROFILES=nosql
fi
NOSQL=false
[[ ",${COMPOSE_PROFILES:-}," == *,nosql,* ]] && NOSQL=true

$DC up -d --wait db
if $NOSQL; then $DC up -d --wait mongo neo4j; fi
# 1. Backup before any migration: a failed migration can be restored (ADR-022).
if $DC exec -T db psql -U "$DATABASE_ADMIN_USER" -d "$DATABASE_NAME" -Atc "SELECT to_regclass('public.users')" | grep -q users; then
  BACKUP_WORKDIR=/opt/campus-booking COMPOSE_FILE=docker-compose.prod.yml BACKUP_DIR=/opt/campus-booking/backups bash ./db-backup.sh
fi
# 2. New image.
$DC pull api web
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
$DC up -d --wait
$DC ps
