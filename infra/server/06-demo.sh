#!/usr/bin/env bash
# The isolated demo environment for the full-stack exam (docs/MOBILE_DEPLOYMENT.md). Run as deploy on the
# server, ONLY after the developer has approved each step:
#   ssh deploy@<server> 'bash -s -- init demo-<date>' < infra/server/06-demo.sh  # env files with new secrets
#   ssh deploy@<server> 'bash -s -- preflight' < infra/server/06-demo.sh   # read-only checks, changes nothing
#   ssh deploy@<server> 'bash -s -- up'        < infra/server/06-demo.sh   # demo containers: roles, schema, seed, start, check
#   ssh deploy@<server> 'bash -s -- check'     < infra/server/06-demo.sh   # read-only: database, logins, API, portal, app inside the server
#   ssh deploy@<server> 'bash -s -- caddy'     < infra/server/06-demo.sh   # production's Caddy also serves the demo sites
#   ssh deploy@<server> 'bash -s -- verify'    < infra/server/06-demo.sh   # read-only: production and demo answer
#   ssh deploy@<server> 'bash -s -- caddy-off' < infra/server/06-demo.sh   # rollback of Caddy only; demo keeps running
#   ssh deploy@<server> 'bash -s -- down'      < infra/server/06-demo.sh   # rollback: Caddy as before, demo stopped
# Needs ~/campus-demo (deploy's home) with docker-compose.demo.yml, demo.env and demo-api.env (see the .example files), and
# Caddyfile.demo, Caddyfile.with-demo and docker-compose.prod-with-demo.yml next to production's compose file.
# Production's own files (.env, Caddyfile, docker-compose.prod.yml) are never changed by this script, and no
# volume is ever removed (no `down -v`).
set -euo pipefail

# Everything is inside main(), and main is only called on the last line. The script is usually piped in with
# `ssh ... 'bash -s -- <action>' < 06-demo.sh`, so bash reads the script itself from stdin, line by line.
# Wrapping it in a function makes bash read the whole file before anything runs; only then is stdin switched to
# /dev/null, so docker commands cannot swallow the rest of the script (and the script no longer stops silently).
main() {
exec </dev/null
ACTION=${1:-preflight}
DEMO_DIR=$HOME/campus-demo # in deploy's home: no sudo needed, and separate from /opt/campus-booking
PROD_DIR=/opt/campus-booking

# init <demo-tag>: writes demo.env and demo-api.env with newly generated passwords and JWT secret (chmod 600).
# Secrets are never printed, except the demo users' password, which goes into README. Refuses to overwrite.
if [ "$ACTION" = init ]; then
  tag=${2:?usage: 06-demo.sh init demo-<date>}
  install -d -m 700 "$DEMO_DIR"
  cd "$DEMO_DIR"
  if [ -e demo.env ] || [ -e demo-api.env ]; then
    echo "STOP: demo.env or demo-api.env already exists" >&2
    exit 1
  fi
  umask 077
  demo_password="Demo-$(openssl rand -hex 4)"
  {
    echo "DEMO_TAG=$tag"
    echo "DATABASE_NAME=campus_booking_demo"
    echo "DATABASE_ADMIN_USER=campus"
    echo "DATABASE_ADMIN_PASSWORD=$(openssl rand -hex 24)"
    echo "DATABASE_MIGRATOR_USER=campus_migrator"
    echo "DATABASE_MIGRATOR_PASSWORD=$(openssl rand -hex 24)"
    echo "DATABASE_READONLY_USER=campus_readonly"
    echo "DATABASE_READONLY_PASSWORD=$(openssl rand -hex 24)"
    echo "SEED_DEMO_PASSWORD=$demo_password"
    echo "DEMO_WEB_DOMAIN=demo.booking.campuskoreskole.dk"
    echo "DEMO_APP_DOMAIN=app.demo.booking.campuskoreskole.dk"
  } >demo.env
  {
    echo "DATABASE_NAME=campus_booking_demo"
    echo "DATABASE_USER=campus_app"
    echo "DATABASE_PASSWORD=$(openssl rand -hex 24)"
    echo "JWT_SECRET=$(openssl rand -hex 32)"
    echo "BOOKING_CANCELLATION_HOURS=24"
    echo "BOOKING_MAX_ACTIVE_DRIVING=3"
    echo "AI_PROVIDER=disabled"
  } >demo-api.env
  ls -l demo.env demo-api.env
  echo "Demo users' password (for README, demo only): $demo_password"
  exit 0
fi

cd "$DEMO_DIR"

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
# Production's Caddy with the demo sites. The demo domains come from their own small env file, so production's
# .env is not edited; the second --env-file only adds DEMO_WEB_DOMAIN and DEMO_APP_DOMAIN.
PROD_DEMO="docker compose -f $PROD_DIR/docker-compose.prod.yml -f $PROD_DIR/docker-compose.prod-with-demo.yml --env-file $PROD_DIR/.env --env-file $DEMO_DIR/caddy-demo.env"
PROD="docker compose -f $PROD_DIR/docker-compose.prod.yml --env-file $PROD_DIR/.env"

fail() { echo "STOP: $*" >&2; exit 1; }
ok() { echo "ok   $*"; }

# One value from production's .env, without loading production's secrets into this shell.
prod_var() { { grep -E "^$1=" "$PROD_DIR/.env" || true; } | tail -1 | cut -d= -f2- | sed -E "s/^['\"](.*)['\"]$/\1/"; }
API_DOMAIN=$(prod_var API_DOMAIN)
WEB_DOMAIN=$(prod_var WEB_DOMAIN)
WEB_DOMAIN=${WEB_DOMAIN:-booking.campuskoreskole.dk}
ipv4() { getent ahostsv4 "$1" | awk 'NR==1{print $1}'; }

answers() { # url expected-text
  local body
  body=$(curl -fsS --max-time 10 "$1" 2>/dev/null) || return 1
  [[ $body == *"$2"* ]]
}

preflight() {
  echo "== Preflight (read-only) =="
  for f in docker-compose.demo.yml demo.env demo-api.env; do
    [ -f "$f" ] || fail "$DEMO_DIR/$f is missing"
  done
  for f in Caddyfile.demo Caddyfile.with-demo docker-compose.prod-with-demo.yml; do
    [ -f "$PROD_DIR/$f" ] || fail "$PROD_DIR/$f is missing"
  done
  ok "files present"
  for f in demo.env demo-api.env; do
    [ "$(stat -c %a "$f")" = 600 ] || fail "$f must be chmod 600"
    ! grep -qE '<(generate|choose|same|commit)' "$f" || fail "$f still has <placeholders>"
  done
  ok "env files filled in and chmod 600"
  # In a subshell, so the API's settings do not leak into the compose commands below.
  (
    load_env demo-api.env
    [ ${#JWT_SECRET} -ge 32 ] || fail "JWT_SECRET is shorter than 32 characters"
    [ "$JWT_SECRET" != "$(prod_var JWT_SECRET)" ] || fail "the demo must not use production's JWT_SECRET"
    [ "$DATABASE_PASSWORD" != "$(prod_var DATABASE_PASSWORD)" ] || fail "the demo must not use production's database password"
    [ "${AI_PROVIDER:-disabled}" = disabled ] || fail "AI_PROVIDER must be disabled on the server"
  )
  [ -n "${SEED_DEMO_PASSWORD:-}" ] || fail "SEED_DEMO_PASSWORD is empty"
  [[ $DEMO_TAG == demo-* ]] || fail "DEMO_TAG must be a demo-<commit> tag, never latest"
  ok "own JWT secret and passwords, AI off, DEMO_TAG=$DEMO_TAG"
  server_ip=$(ipv4 "$WEB_DOMAIN")
  for d in "$DEMO_WEB_DOMAIN" "$DEMO_APP_DOMAIN"; do
    ip=$(ipv4 "$d")
    [ -n "$server_ip" ] && [ "$ip" = "$server_ip" ] || fail "DNS: $d points to '${ip:-nothing}', not this server (${server_ip:-?})"
  done
  ok "DNS for $DEMO_WEB_DOMAIN and $DEMO_APP_DOMAIN points to $server_ip, like $WEB_DOMAIN"
  docker compose version
  avail=$(free -m | awk '/^Mem:/{print $7}')
  # The demo's memory limits add up to about 1.1 GiB; in use it is typically a third of that.
  [ "$avail" -ge 800 ] || fail "only ${avail} MiB RAM available"
  ok "${avail} MiB RAM available"
  answers "https://$API_DOMAIN/api/health" '"status":"ok"' || fail "production's API does not answer before the change"
  ok "production answers"
  echo "Preflight OK"
}

# Read-only checks INSIDE the server, before any public address exists: database rows, API (login for all three
# roles, free times, progress), portal and app web build. Runs from the demo API container, which can reach
# demo-web and demo-app on the demo network. Prints no secrets.
check() {
  echo "== Internal check (read-only) =="
  for _ in $(seq 1 30); do
    [ "$(docker inspect -f '{{.State.Health.Status}}' "$($DC ps -q demo-api)" 2>/dev/null)" = healthy ] && break
    sleep 3
  done
  $DC exec -T demo-db psql -U "$DATABASE_ADMIN_USER" -d "${DATABASE_NAME:-campus_booking_demo}" -tA -c \
    "SELECT 'users ' || role || ': ' || count(*) FROM users GROUP BY role UNION ALL
     SELECT 'lessons: ' || count(*) FROM lessons UNION ALL SELECT 'bookings: ' || count(*) FROM bookings"
  $DC exec -T -e SEED_DEMO_PASSWORD demo-api node --input-type=module -e '
    const api = "http://localhost:3000/api";
    const pw = process.env.SEED_DEMO_PASSWORD;
    let failed = 0;
    const report = (ok, text) => { console.log((ok ? "ok   " : "FAIL ") + text); if (!ok) failed++; };
    const login = async (email, portal) => {
      const r = await fetch(api + "/auth/login", { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password: pw, portal }) });
      report(r.ok, "login " + email + " (" + portal + "): HTTP " + r.status);
      return r.ok ? (await r.json()) : null;
    };
    const health = await fetch(api + "/health").then((r) => r.json()).catch(() => null);
    report(health?.status === "ok", "API health " + JSON.stringify(health));
    const student = await login("emma.hansen@example.com", "student");
    await login("anna.kjaer@example.com", "staff");
    await login("admin@example.com", "staff");
    if (student) {
      const auth = { authorization: "Bearer " + student.accessToken };
      const free = await fetch(api + "/lessons?type=driving&onlyAvailable=true&limit=100", { headers: auth }).then((r) => r.json());
      report(Array.isArray(free.items) && free.items.length > 0, "free driving lessons for the student: " + (free.items?.length ?? "?"));
      const mine = await fetch(api + "/bookings", { headers: auth });
      report(mine.ok, "GET /bookings: HTTP " + mine.status);
      const progress = await fetch(api + "/students/" + student.user.id + "/progress", { headers: auth });
      report(progress.ok, "GET progress: HTTP " + progress.status);
    }
    const web = await fetch("http://demo-web:3000/").catch(() => null);
    report(web?.ok, "portal (demo-web): HTTP " + web?.status);
    const app = await fetch("http://demo-app/").catch(() => null);
    const html = app?.ok ? await app.text() : "";
    report(app?.ok && html.includes("<html"), "app web build (demo-app): HTTP " + app?.status);
    const deep = await fetch("http://demo-app/tid/123").catch(() => null);
    report(deep?.ok, "app deep link served by index.html: HTTP " + deep?.status);
    console.log(failed ? failed + " check(s) failed" : "Internal check OK");
    process.exit(failed ? 1 : 0);
  '
}

# Production (Databaser 2): API health and portal over HTTPS. Returns non-zero if either fails.
prod_ok() {
  local failed=0
  answers "https://$API_DOMAIN/api/health" '"status":"ok"' && ok "production API https://$API_DOMAIN" || { echo "FAIL production API https://$API_DOMAIN"; failed=1; }
  answers "https://$WEB_DOMAIN/api/health" '"status":"ok"' && ok "production portal /api https://$WEB_DOMAIN" || { echo "FAIL production portal /api"; failed=1; }
  curl -fsS -o /dev/null --max-time 10 "https://$WEB_DOMAIN/" && ok "production portal https://$WEB_DOMAIN" || { echo "FAIL production portal https://$WEB_DOMAIN"; failed=1; }
  return $failed
}

# Production is checked several times before anything is concluded: Caddy needs a few seconds to start.
wait_for_prod() {
  for _ in $(seq 1 12); do
    prod_ok >/dev/null 2>&1 && return 0
    sleep 5
  done
  prod_ok
}

# The demo sites. The first certificates for new domains take up to a minute, so this waits for them.
demo_ok() {
  local failed=0
  for _ in $(seq 1 24); do
    answers "https://$DEMO_APP_DOMAIN/api/health" '"status":"ok"' && answers "https://$DEMO_WEB_DOMAIN/api/health" '"status":"ok"' && break
    sleep 5
  done
  answers "https://$DEMO_WEB_DOMAIN/api/health" '"status":"ok"' && ok "demo API https://$DEMO_WEB_DOMAIN/api" || { echo "FAIL demo API via $DEMO_WEB_DOMAIN"; failed=1; }
  curl -fsS -o /dev/null --max-time 10 "https://$DEMO_WEB_DOMAIN/" && ok "demo portal https://$DEMO_WEB_DOMAIN" || { echo "FAIL demo portal"; failed=1; }
  answers "https://$DEMO_APP_DOMAIN/api/health" '"status":"ok"' && ok "demo API https://$DEMO_APP_DOMAIN/api" || { echo "FAIL demo API via $DEMO_APP_DOMAIN"; failed=1; }
  answers "https://$DEMO_APP_DOMAIN/" '<html' && ok "app web build https://$DEMO_APP_DOMAIN" || { echo "FAIL app web build"; failed=1; }
  return $failed
}

# Certificate issuer and expiry for every site, and HTTP -> HTTPS redirect.
certs() {
  local d info
  for d in "$API_DOMAIN" "$WEB_DOMAIN" "$DEMO_WEB_DOMAIN" "$DEMO_APP_DOMAIN"; do
    info=$(echo | openssl s_client -servername "$d" -connect "$d:443" 2>/dev/null | openssl x509 -noout -issuer -enddate 2>/dev/null | tr '\n' ' ' || true)
    [ -n "$info" ] && ok "TLS $d: $info" || echo "FAIL TLS $d: no certificate"
    case "$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "http://$d/" || true)" in
      301 | 308) ok "http://$d redirects to HTTPS" ;;
      *) echo "WARN http://$d does not redirect" ;;
    esac
  done
}

resources() {
  free -h
  docker stats --no-stream --format '{{.Name}} {{.MemUsage}} {{.CPUPerc}}'
  df -h / | tail -1
}

verify() {
  echo "== Verify (read-only) =="
  local failed=0
  prod_ok || failed=1
  demo_ok || failed=1
  certs
  $DC ps
  resources
  return $failed
}

# Production's Caddy back to its normal configuration (without the demo sites). The demo keeps running.
caddy_off() {
  $PROD up -d --no-deps caddy
}

case "$ACTION" in
  preflight)
    preflight
    ;;
  up)
    preflight
    $DC pull
    # --wait: return only when demo-db is healthy (its healthcheck), so the migrations below never start
    # before Postgres accepts connections. depends_on cannot help here: `run --no-deps` skips it.
    $DC up -d --wait demo-db
    # Same steps as production's deploy, in the demo's own database: roles, migrations, roles again.
    $DC run --rm --no-deps -e DATABASE_ADMIN_USER -e DATABASE_ADMIN_PASSWORD -e DATABASE_MIGRATOR_USER \
      -e DATABASE_MIGRATOR_PASSWORD -e DATABASE_READONLY_USER -e DATABASE_READONLY_PASSWORD \
      demo-api node apps/api/dist/database/roles.js
    $DC run --rm --no-deps -e DATABASE_MIGRATOR_USER -e DATABASE_MIGRATOR_PASSWORD \
      demo-api node node_modules/typeorm/cli.js migration:run -d apps/api/dist/database/data-source.js
    $DC run --rm --no-deps -e DATABASE_ADMIN_USER -e DATABASE_ADMIN_PASSWORD -e DATABASE_MIGRATOR_USER \
      -e DATABASE_MIGRATOR_PASSWORD -e DATABASE_READONLY_USER -e DATABASE_READONLY_PASSWORD \
      demo-api node apps/api/dist/database/roles.js
    # Synthetic demo data; skipped (nothing changed) if the demo database already has users.
    $DC run --rm --no-deps -e DATABASE_MIGRATOR_USER -e DATABASE_MIGRATOR_PASSWORD -e SEED_DEMO_PASSWORD \
      demo-api node apps/api/dist/database/seed.js
    $DC up -d
    $DC ps
    check
    free -h
    ;;
  check)
    check
    ;;
  caddy)
    preflight
    printf 'DEMO_WEB_DOMAIN=%s\nDEMO_APP_DOMAIN=%s\n' "$DEMO_WEB_DOMAIN" "$DEMO_APP_DOMAIN" >caddy-demo.env
    chmod 600 caddy-demo.env
    # Check the combined configuration in a throw-away container before production's Caddy is touched.
    docker run --rm --network none \
      -e API_DOMAIN="$API_DOMAIN" -e WEB_DOMAIN="$WEB_DOMAIN" -e ACME_EMAIL="$(prod_var ACME_EMAIL)" \
      -e DEMO_WEB_DOMAIN -e DEMO_APP_DOMAIN \
      -v "$PROD_DIR/Caddyfile.with-demo:/etc/caddy/Caddyfile:ro" -v "$PROD_DIR/Caddyfile:/etc/caddy/prod.caddy:ro" \
      -v "$PROD_DIR/Caddyfile.demo:/etc/caddy/demo.caddy:ro" \
      caddy:2 caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
    ok "combined Caddy configuration is valid"
    # Keep a copy of production's Caddy and compose settings as they are now (rollback = `down`).
    backup="$DEMO_DIR/backup-$(date -u +%Y%m%dT%H%M%SZ)"
    mkdir -p "$backup"
    cp -p "$PROD_DIR/Caddyfile" "$PROD_DIR/docker-compose.prod.yml" "$backup/"
    docker inspect "$($PROD ps -q caddy)" >"$backup/caddy-container.json"
    ok "copy of production's Caddy settings in $backup"
    # The merged compose settings must mount the combined Caddyfile; otherwise stop before touching anything.
    $PROD_DEMO config caddy | grep -q 'Caddyfile.with-demo' || fail "compose override does not mount Caddyfile.with-demo"
    ok "compose override mounts the combined Caddyfile"
    # --no-deps: only the Caddy container is recreated; production's API, web and databases are untouched.
    $PROD_DEMO up -d --no-deps caddy
    if ! wait_for_prod; then
      echo "Production does not answer with the demo sites: rolling Caddy back to its normal configuration."
      caddy_off
      wait_for_prod && echo "Rollback done: production answers again." || echo "STOP: production still fails after rollback; check 'docker compose logs caddy' in $PROD_DIR"
      exit 1
    fi
    ok "production answers with the demo sites switched on"
    verify
    ;;
  verify)
    verify
    ;;
  set-tag)
    # Switch the demo to other images. Data, accounts and passwords stay; run `up` afterwards.
    # Rollback = set-tag <previous tag>, then up (the previous tag is printed here).
    new=${2:?usage: 06-demo.sh set-tag demo-<name>}
    [[ $new == demo-* ]] || fail "the tag must start with demo-"
    sed -i "s/^DEMO_TAG=.*/DEMO_TAG=$new/" demo.env
    echo "DEMO_TAG: $DEMO_TAG -> $new (rollback: set-tag $DEMO_TAG, then up)"
    ;;
  caddy-off)
    caddy_off
    wait_for_prod
    ;;
  status)
    $DC ps
    docker stats --no-stream --format '{{.Name}} {{.MemUsage}}'
    ;;
  down)
    # Rollback: production's Caddy goes back to its normal configuration, then the demo stops.
    # Data is kept (no -v), so `up` can start the demo again with the same accounts.
    caddy_off
    $DC down
    ;;
  *)
    echo "Usage: 06-demo.sh [init <tag>|set-tag <tag>|preflight|up|check|caddy|verify|status|caddy-off|down]" >&2
    exit 1
    ;;
esac
}

main "$@"
