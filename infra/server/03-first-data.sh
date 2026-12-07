#!/usr/bin/env bash
# Run once as deploy on the server after the first deploy:
#   ssh deploy@65.108.144.218 'bash -s' < infra/server/03-first-data.sh
# Seeds the FICTIVE demo data (refuses if users exist; reset is impossible in production) and copies
# it to MongoDB and Neo4j with the migrator. Then shows resource usage.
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
if [ -z "${COMPOSE_PROFILES:-}" ] && [[ "${DEPLOY_PROFILES:-}" == *nosql* ]]; then export COMPOSE_PROFILES=nosql; fi
DC="docker compose -f docker-compose.prod.yml --env-file .env"
$DC run --rm --no-deps -e DATABASE_MIGRATOR_USER -e DATABASE_MIGRATOR_PASSWORD -e SEED_DEMO_PASSWORD \
  api node apps/api/dist/database/seed.js
$DC run --rm --no-deps -e DATABASE_READONLY_USER -e DATABASE_READONLY_PASSWORD -e MONGODB_MIGRATOR_URI \
  -e NEO4J_URI -e NEO4J_USER -e NEO4J_PASSWORD api node apps/api/dist/migrator/migrate-nosql.js
curl -fsS "https://$API_DOMAIN/api/health" && echo
bash ./stats.sh
