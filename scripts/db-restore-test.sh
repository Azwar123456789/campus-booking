#!/usr/bin/env bash
# "A backup that was never restored is not a backup" (Database Security s. 8).
# Restores the newest dump into a scratch database and compares row counts with the live database.
set -euo pipefail
cd "$(dirname "$0")/.."
set -a; [ -f .env ] && source .env; set +a
FILE=${COMPOSE_FILE:-infra/docker-compose.yml}
DIR=${BACKUP_DIR:-backups}
DUMP=$(ls -t "$DIR"/campus_booking-*.dump | head -1)
DC="docker compose --env-file .env -f $FILE exec -T db"
SCRATCH=campus_booking_restore_test
$DC psql -U "$DATABASE_ADMIN_USER" -d postgres -q -c "DROP DATABASE IF EXISTS $SCRATCH" -c "CREATE DATABASE $SCRATCH"
$DC pg_restore -U "$DATABASE_ADMIN_USER" -d "$SCRATCH" --no-owner --exit-on-error <"$DUMP"
COUNTS="SELECT 'users', count(*) FROM users UNION ALL SELECT 'lessons', count(*) FROM lessons
        UNION ALL SELECT 'bookings', count(*) FROM bookings UNION ALL SELECT 'ai_student_summaries', count(*) FROM ai_student_summaries
        ORDER BY 1"
LIVE=$($DC psql -U "$DATABASE_ADMIN_USER" -d "$DATABASE_NAME" -At -c "$COUNTS")
RESTORED=$($DC psql -U "$DATABASE_ADMIN_USER" -d "$SCRATCH" -At -c "$COUNTS")
$DC psql -U "$DATABASE_ADMIN_USER" -d postgres -q -c "DROP DATABASE $SCRATCH"
echo "Restored $DUMP"
paste <(echo "$LIVE") <(echo "$RESTORED") | sed 's/^/live|restored: /'
if [ "$LIVE" != "$RESTORED" ]; then echo "RESTORE TEST FAILED: counts differ"; exit 1; fi
echo "RESTORE TEST OK"
