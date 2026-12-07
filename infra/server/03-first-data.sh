#!/usr/bin/env bash
# Run once as deploy on the server after the first deploy:
#   ssh deploy@65.108.144.218 'bash -s' < infra/server/03-first-data.sh
# Seeds the FICTIVE demo data (refuses if users exist; reset is impossible in production) and copies
# it to MongoDB and Neo4j with the migrator. Then shows resource usage.
set -euo pipefail
cd /opt/campus-booking
set -a; source .env; set +a
DC="docker compose -f docker-compose.prod.yml --env-file .env"
$DC run --rm --no-deps -e DATABASE_MIGRATOR_USER -e DATABASE_MIGRATOR_PASSWORD -e SEED_DEMO_PASSWORD \
  api node apps/api/dist/database/seed.js
$DC run --rm --no-deps -e DATABASE_READONLY_USER -e DATABASE_READONLY_PASSWORD -e MONGODB_MIGRATOR_URI \
  -e NEO4J_URI -e NEO4J_USER -e NEO4J_PASSWORD api node apps/api/dist/migrator/migrate-nosql.js
curl -fsS "https://$API_DOMAIN/api/health" && echo
bash ./stats.sh
