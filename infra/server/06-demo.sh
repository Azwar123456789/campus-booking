#!/usr/bin/env bash
# The isolated demo environment for the full-stack exam (docs/MOBILE_DEPLOYMENT.md). Run as deploy on the
# server, ONLY after the developer has approved it:
#   ssh deploy@<server> 'bash -s' < infra/server/06-demo.sh            # first start: roles, schema, seed
#   ssh deploy@<server> 'bash -s -- caddy' < infra/server/06-demo.sh   # then: production Caddy serves the demo
#   ssh deploy@<server> 'bash -s -- down' < infra/server/06-demo.sh    # after the exam: stop the demo
# Needs /opt/campus-demo with docker-compose.demo.yml, demo.env and demo-api.env (see the .example files),
# and DEMO_WEB_DOMAIN/DEMO_APP_DOMAIN in /opt/campus-booking/.env plus Caddyfile.demo, Caddyfile.with-demo
# and docker-compose.prod-with-demo.yml next to production's compose file.
set -euo pipefail
exec </dev/null
ACTION=${1:-up}
cd /opt/campus-demo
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
load_env demo.env
DC="docker compose -f docker-compose.demo.yml --env-file demo.env"
PROD="docker compose -f /opt/campus-booking/docker-compose.prod.yml -f /opt/campus-booking/docker-compose.prod-with-demo.yml --env-file /opt/campus-booking/.env"

case "$ACTION" in
  up)
    free -h
    $DC pull
    $DC up -d demo-db
    # Same steps as production's deploy, in the demo's own database: roles, migrations, roles again.
    $DC run --rm --no-deps -e DATABASE_ADMIN_USER -e DATABASE_ADMIN_PASSWORD -e DATABASE_MIGRATOR_USER \
      -e DATABASE_MIGRATOR_PASSWORD -e DATABASE_READONLY_USER -e DATABASE_READONLY_PASSWORD \
      demo-api node apps/api/dist/database/roles.js
    $DC run --rm --no-deps -e DATABASE_MIGRATOR_USER -e DATABASE_MIGRATOR_PASSWORD \
      demo-api node node_modules/typeorm/cli.js migration:run -d apps/api/dist/database/data-source.js
    $DC run --rm --no-deps -e DATABASE_ADMIN_USER -e DATABASE_ADMIN_PASSWORD -e DATABASE_MIGRATOR_USER \
      -e DATABASE_MIGRATOR_PASSWORD -e DATABASE_READONLY_USER -e DATABASE_READONLY_PASSWORD \
      demo-api node apps/api/dist/database/roles.js
    # Synthetic demo data; refuses if users already exist.
    $DC run --rm --no-deps -e DATABASE_MIGRATOR_USER -e DATABASE_MIGRATOR_PASSWORD -e SEED_DEMO_PASSWORD \
      demo-api node apps/api/dist/database/seed.js
    $DC up -d
    $DC ps
    free -h
    ;;
  caddy)
    # --no-deps: only the Caddy container is recreated; production's API, web and databases are untouched.
    $PROD up -d --no-deps caddy
    ;;
  down)
    # Production's Caddy first goes back to its normal configuration, then the demo stops (data kept).
    docker compose -f /opt/campus-booking/docker-compose.prod.yml --env-file /opt/campus-booking/.env up -d --no-deps caddy
    $DC down
    ;;
  *)
    echo "Usage: 06-demo.sh [up|caddy|down]" >&2
    exit 1
    ;;
esac
