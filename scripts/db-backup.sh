#!/usr/bin/env bash
# Logical, hot backup of PostgreSQL with pg_dump (Database Security s. 6–8, ADR-026).
# pg_dump reads one consistent MVCC snapshot, so the API can keep running while it backs up.
# Custom format (-Fc): compressed, and pg_restore can restore single tables.
#
#   bash scripts/db-backup.sh            # local (docker-compose.yml)
#   COMPOSE_FILE=docker-compose.prod.yml bash scripts/db-backup.sh   # on the server
set -euo pipefail
cd "${BACKUP_WORKDIR:-$(dirname "$0")/..}"
set -a; [ -f .env ] && source .env; set +a
FILE=${COMPOSE_FILE:-infra/docker-compose.yml}
DIR=${BACKUP_DIR:-backups}
KEEP_DAYS=${BACKUP_KEEP_DAYS:-14}
mkdir -p "$DIR"
STAMP=$(date -u +%Y%m%dT%H%M%SZ)
OUT="$DIR/campus_booking-$STAMP.dump"
docker compose --env-file .env -f "$FILE" exec -T db \
  pg_dump -U "$DATABASE_ADMIN_USER" -d "$DATABASE_NAME" -Fc --no-owner >"$OUT"
# Old backups are deleted after KEEP_DAYS days. The copy outside the server is made by the caller (ADR-026).
find "$DIR" -name 'campus_booking-*.dump' -mtime +"$KEEP_DAYS" -delete
echo "$OUT ($(du -h "$OUT" | cut -f1))"
