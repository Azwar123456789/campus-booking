#!/usr/bin/env bash
# Run as deploy on the server (scripts/verify-production.sh does it over SSH): container state, a fresh
# Postgres → MongoDB/Neo4j migration with validation (resets the demo copies), roles and resources.
set -uo pipefail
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
if [ -z "${COMPOSE_PROFILES:-}" ] && [[ "${DEPLOY_PROFILES:-}" == *nosql* ]]; then export COMPOSE_PROFILES=nosql; fi
DC="docker compose -f docker-compose.prod.yml --env-file .env"
FAIL=0
echo "== containers"; $DC ps --format 'table {{.Service}}\t{{.Status}}'
echo "== Postgres version and logins"
$DC exec -T db psql -U "$DATABASE_ADMIN_USER" -d "$DATABASE_NAME" -Atc "SELECT version()" | cut -c1-40
$DC exec -T db psql -U "$DATABASE_ADMIN_USER" -d "$DATABASE_NAME" -Atc \
  "SELECT rolname || ' super=' || rolsuper || ' limit=' || rolconnlimit FROM pg_roles WHERE rolname LIKE 'campus_%' ORDER BY 1"
$DC exec -T db psql -U "$DATABASE_ADMIN_USER" -d "$DATABASE_NAME" -Atc \
  "SELECT 'migrations: ' || string_agg(name, ', ' ORDER BY id) FROM migrations"
$DC exec -T db psql -U "$DATABASE_ADMIN_USER" -d "$DATABASE_NAME" -Atc \
  "SELECT 'rows: users=' || (SELECT count(*) FROM users) || ' lessons=' || (SELECT count(*) FROM lessons) || ' bookings=' || (SELECT count(*) FROM bookings) || ' ai_summaries=' || (SELECT count(*) FROM ai_student_summaries)"
echo "== migrator: Postgres → MongoDB + Neo4j with validation"
export DATABASE_READONLY_USER DATABASE_READONLY_PASSWORD MONGODB_MIGRATOR_URI NEO4J_URI NEO4J_USER NEO4J_PASSWORD
$DC run --rm --no-deps -e DATABASE_READONLY_USER -e DATABASE_READONLY_PASSWORD -e MONGODB_MIGRATOR_URI \
  -e NEO4J_URI -e NEO4J_USER -e NEO4J_PASSWORD api node apps/api/dist/migrator/migrate-nosql.js || FAIL=1
echo "== backup"
BACKUP_WORKDIR=/opt/campus-booking COMPOSE_FILE=docker-compose.prod.yml BACKUP_DIR=/opt/campus-booking/backups bash ./db-backup.sh || FAIL=1
echo "== resources"
bash ./stats.sh
[ $FAIL -eq 0 ] && echo "SERVER CHECK COMPLETE"
exit $FAIL
