#!/usr/bin/env bash
# Runs every check that needs Docker, a database or network on the developer's Mac and writes the
# results to .verify/ (git-ignored), so the full state can be reviewed afterwards (PLAN.md).
#
#   bash scripts/verify-db-exam.sh            # everything
#   bash scripts/verify-db-exam.sh check      # only the named steps
set -uo pipefail
cd "$(dirname "$0")/.."
OUT=.verify
mkdir -p "$OUT"
export DOCKER_CONTEXT=orbstack
COMPOSE="docker compose --env-file .env -f infra/docker-compose.yml"

ONLY=("$@")
want() { [ ${#ONLY[@]} -eq 0 ] || [[ " ${ONLY[*]} " == *" $1 "* ]]; }

: >"$OUT/summary.txt"
# Only ever local development and test data (seed resets, tests truncate, NoSQL tests replace data).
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
case "${DATABASE_HOST:-}" in localhost|127.0.0.1) ;; *) echo "Refusing: DATABASE_HOST is not local"; exit 1 ;; esac
step() {
  local name=$1
  shift
  want "$name" || return 0
  printf '%-14s ' "$name"
  if "$@" >"$OUT/$name.log" 2>&1; then
    echo "ok"
    echo "$name OK" >>"$OUT/summary.txt"
  else
    echo "FEJL (se $OUT/$name.log)"
    echo "$name FAILED" >>"$OUT/summary.txt"
  fi
}

step install npm install
step db-up npm run db:up
step roles npm run db:roles
step migrate npm run db:migrate
step seed env SEED_RESET=true npm run db:seed   # fictive demo data only
step check npm run check
step migration-check npm run migration:check -w @campus-booking/api   # entities = migrations (also in CI)
step nosql-up npm run nosql:up
step nosql-migrate npm run nosql:migrate
step test-nosql npm run test:nosql
step nosql-restore npm run nosql:migrate   # demo data back after the tests
step perf bash scripts/perf-analysis.sh
step backup bash scripts/db-backup.sh
step restore-test bash scripts/db-restore-test.sh
step image docker build --platform linux/amd64 -f apps/api/Dockerfile -t campus-booking-api:verify .
# Fails only on high/critical findings in what runs in production; moderate findings are assessed in SECURITY.md.
step audit npm audit --omit=dev --audit-level=high

date >>"$OUT/summary.txt"
echo
cat "$OUT/summary.txt"
