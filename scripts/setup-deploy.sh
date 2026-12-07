#!/usr/bin/env bash
# Run ONCE on your Mac after infra/server/01-bootstrap.sh (ADR-024, ADR-034):
#   ACME_EMAIL=you@example.com bash scripts/setup-deploy.sh
# 1. Creates a separate ed25519 key that only GitHub Actions uses to deploy (no passphrase, deploy user only).
# 2. Creates /opt/campus-booking/.env and api.env ON THE SERVER with random secrets (never overwritten,
#    never printed, never stored in Git or on this Mac).
# 3. Sets the GitHub Actions secrets with gh.
# Your own SSH key may ask for its passphrase; that happens locally in ssh.
set -euo pipefail
cd "$(dirname "$0")/.."
HOST=${DEPLOY_HOST:-65.108.144.218}
DOMAIN=${API_DOMAIN:-api.booking.campuskoreskole.dk}
: "${ACME_EMAIL:?set ACME_EMAIL (e-mail for ACME)}"
KEY="$HOME/.ssh/campus_booking_deploy"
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
load_env .env   # only SEED_DEMO_PASSWORD is reused (the demo password you already know)

echo '== 1. deploy key for GitHub Actions'
[ -f "$KEY" ] || ssh-keygen -t ed25519 -N '' -C 'github-actions-deploy@campus-booking' -f "$KEY" >/dev/null
ssh "deploy@$HOST" "grep -qxF '$(cat "$KEY.pub")' ~/.ssh/authorized_keys || echo '$(cat "$KEY.pub")' >> ~/.ssh/authorized_keys"
ssh -i "$KEY" -o IdentitiesOnly=yes "deploy@$HOST" true && echo 'deploy key works'

echo '== 2. secrets on the server (created once, chmod 600)'
ssh "deploy@$HOST" bash -s -- "$DOMAIN" "$ACME_EMAIL" "$SEED_DEMO_PASSWORD" <<'REMOTE'
set -euo pipefail
cd /opt/campus-booking
umask 077
r() { openssl rand -hex 24; }
if [ ! -f .env ]; then
  APP=$(r); MONGO_APP=$(r); MONGO_MIG=$(r); NEO=$(r)
  cat > .env <<ENV
API_DOMAIN=$1
ACME_EMAIL=$2
API_TAG=latest
COMPOSE_PROFILES=nosql
DATABASE_NAME=campus_booking
DATABASE_ADMIN_USER=campus
DATABASE_ADMIN_PASSWORD=$(r)
DATABASE_MIGRATOR_USER=campus_migrator
DATABASE_MIGRATOR_PASSWORD=$(r)
DATABASE_USER=campus_app
DATABASE_PASSWORD=$APP
DATABASE_READONLY_USER=campus_readonly
DATABASE_READONLY_PASSWORD=$(r)
SEED_DEMO_PASSWORD=$3
MONGO_ROOT_PASSWORD=$(r)
MONGO_APP_PASSWORD=$MONGO_APP
MONGO_MIGRATOR_PASSWORD=$MONGO_MIG
MONGODB_MIGRATOR_URI='mongodb://campus_migrator:$MONGO_MIG@mongo:27017/campus?authSource=campus&directConnection=true'
NEO4J_URI=bolt://neo4j:7687
NEO4J_USER=neo4j
NEO4J_PASSWORD=$NEO
ENV
  cat > api.env <<ENV
DATABASE_NAME=campus_booking
DATABASE_USER=campus_app
DATABASE_PASSWORD=$APP
JWT_SECRET=$(openssl rand -hex 32)
BOOKING_CANCELLATION_HOURS=24
BOOKING_MAX_ACTIVE_DRIVING=3
AI_PROVIDER=disabled
MONGODB_URI='mongodb://campus_app:$MONGO_APP@mongo:27017/campus?authSource=campus&directConnection=true'
NEO4J_URI=bolt://neo4j:7687
NEO4J_USER=neo4j
NEO4J_PASSWORD=$NEO
ENV
  echo 'created .env and api.env'
else
  echo '.env already exists – left unchanged'
fi
ls -l .env api.env
REMOTE

echo '== 3. GitHub Actions secrets'
gh secret set DEPLOY_HOST --body "$HOST"
gh secret set DEPLOY_USER --body deploy
gh secret set API_DOMAIN --body "$DOMAIN"
gh secret set DEPLOY_SSH_KEY < "$KEY"
ssh-keyscan -t ed25519 "$HOST" 2>/dev/null | gh secret set DEPLOY_KNOWN_HOSTS
gh secret list
echo 'Done. Next: create the DNS records, then run the Deploy workflow.'
