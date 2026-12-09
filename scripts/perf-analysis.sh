#!/usr/bin/env bash
# Rebuilds the performance database (campus_booking_perf, ~330,000 lessons of 90 minutes) on the local
# PostgreSQL 18 and runs the EXPLAIN ANALYZE analysis from docs/PERFORMANCE.md several times:
#   1. one first run right after the data is loaded, before VACUUM ("cold": no visibility map yet,
#      but the pages are still in memory from the load, so not a cold cache),
#   2. VACUUM (ANALYZE), one discarded warm-up run, then PERF_RUNS warm runs (default 5).
# Output in .verify/perf/: environment, facts, all plans, times.tsv and summary.md (min/median/max).
# Never touches the demo database or production: it only drops and creates campus_booking_perf.
set -euo pipefail
cd "$(dirname "$0")/.."
RUNS=${PERF_RUNS:-5}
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
OUT=.verify/perf
mkdir -p "$OUT"
rm -f "$OUT"/*.txt "$OUT"/*.tsv "$OUT"/*.md

{
  echo "Date: $(date -u +%Y-%m-%dT%H:%M:%SZ)"
  echo "Git commit: $(git rev-parse --short HEAD) ($(git rev-parse --abbrev-ref HEAD))"
  echo "Machine: $(sysctl -n hw.model 2>/dev/null || uname -m), $(sysctl -n machdep.cpu.brand_string 2>/dev/null || true)"
  echo "Memory: $(( $(sysctl -n hw.memsize 2>/dev/null || echo 0) / 1073741824 )) GB, macOS $(sw_vers -productVersion 2>/dev/null || uname -r)"
  echo "Docker: $(docker info --format '{{.ServerVersion}}, {{.NCPU}} CPUs, {{.MemTotal}} bytes for containers' 2>/dev/null || true)"
  echo "Warm runs: $RUNS"
} >"$OUT/environment.txt"

PSQL -U "$DATABASE_ADMIN_USER" -d postgres \
  -c "DROP DATABASE IF EXISTS campus_booking_perf" -c "CREATE DATABASE campus_booking_perf"
# Same roles and schema as the real database: db:roles, then the migrations as the owner.
DATABASE_NAME=campus_booking_perf DATABASE_TEST_NAME=campus_booking_perf npm run db:roles -w @campus-booking/api
DATABASE_NAME=campus_booking_perf npm run migration:run -w @campus-booking/api
start=$SECONDS
PSQL -U "$DATABASE_MIGRATOR_USER" -d campus_booking_perf < docs/sql/perf/01-perf-data.sql
echo "Data load: $((SECONDS - start)) s" >>"$OUT/environment.txt"
PSQL -U "$DATABASE_READONLY_USER" -d campus_booking_perf < docs/sql/perf/00-facts.sql > "$OUT/facts.txt"

run() { # $1 = phase (cold, warmup, warm), $2 = run number
  PSQL -U "$DATABASE_READONLY_USER" -d campus_booking_perf < docs/sql/perf/02-explain.sql > "$OUT/$1-$2-explain.txt"
  PSQL -U "$DATABASE_MIGRATOR_USER" -d campus_booking_perf < docs/sql/perf/03-experiments.sql > "$OUT/$1-$2-experiments.txt"
  if [ "$1" != warmup ]; then
    cat "$OUT/$1-$2-explain.txt" "$OUT/$1-$2-experiments.txt" |
      LC_ALL=C awk -v phase="$1" -v run="$2" -f scripts/perf/parse.awk >> "$OUT/times.tsv"
  fi
}

run cold 1
PSQL -U "$DATABASE_MIGRATOR_USER" -d campus_booking_perf -c "VACUUM (ANALYZE) users, student_profiles, lessons, bookings"
run warmup 1
for i in $(seq 1 "$RUNS"); do run warm "$i"; done

LC_ALL=C awk -f scripts/perf/summary.awk "$OUT/times.tsv" > "$OUT/summary.md"
cat "$OUT/environment.txt"
cat "$OUT/summary.md"
echo "Plans: $OUT/cold-1-*.txt (cold) and $OUT/warm-1-*.txt (warm). Facts: $OUT/facts.txt"
