#!/usr/bin/env bash
# Rebuilds the performance database (campus_booking_perf) with ~330,000 lessons and runs the EXPLAIN
# analysis from docs/PERFORMANCE.md on the local PostgreSQL 18. Output: .verify/perf-*.txt
set -euo pipefail
cd "$(dirname "$0")/.."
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
export DOCKER_CONTEXT=orbstack
COMPOSE="docker compose --env-file .env -f infra/docker-compose.yml"
PSQL() { $COMPOSE exec -T db psql -v ON_ERROR_STOP=1 -q "$@"; }
mkdir -p .verify

PSQL -U "$DATABASE_ADMIN_USER" -d postgres \
  -c "DROP DATABASE IF EXISTS campus_booking_perf" -c "CREATE DATABASE campus_booking_perf"
# Same roles and schema as the real database: db:roles, then the migrations as the owner.
DATABASE_NAME=campus_booking_perf DATABASE_TEST_NAME=campus_booking_perf npm run db:roles -w @campus-booking/api
DATABASE_NAME=campus_booking_perf npm run migration:run -w @campus-booking/api
PSQL -U "$DATABASE_MIGRATOR_USER" -d campus_booking_perf < docs/sql/perf/01-perf-data.sql
PSQL -U "$DATABASE_READONLY_USER" -d campus_booking_perf < docs/sql/perf/02-explain.sql > .verify/perf-explain.txt
PSQL -U "$DATABASE_MIGRATOR_USER" -d campus_booking_perf < docs/sql/perf/03-experiments.sql > .verify/perf-experiments.txt
grep -E "^###|Execution Time" .verify/perf-explain.txt .verify/perf-experiments.txt
