#!/usr/bin/env bash
# Changes the demo users' password on the server without touching any other data (docs/SECURITY.md).
# Run interactively:  ssh -t deploy@65.108.144.218 'bash /opt/campus-booking/05-rotate-demo-password.sh'
# The passwords are typed hidden, never printed, and only stored in /opt/campus-booking/.env (chmod 600).
set -euo pipefail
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
read -rs -p "Current demo password: " OLD </dev/tty; echo
read -rs -p "New demo password (min. 12 characters): " NEW </dev/tty; echo
read -rs -p "New demo password again: " AGAIN </dev/tty; echo
[ "$NEW" = "$AGAIN" ] || { echo "The two new passwords differ. Nothing changed."; exit 1; }
[ ${#NEW} -ge 12 ] || { echo "At least 12 characters. Nothing changed."; exit 1; }
case "$NEW" in *"'"*) echo "Do not use ' in the password (it quotes the value in .env). Nothing changed."; exit 1 ;; esac
load_env .env
export DATABASE_MIGRATOR_USER DATABASE_MIGRATOR_PASSWORD
export SEED_DEMO_PASSWORD="$NEW" DEMO_PASSWORD_OLD="$OLD"
DC="docker compose -f docker-compose.prod.yml --env-file .env"
# 1. The database first: if this fails, .env still holds the password that works.
$DC run --rm --no-deps -T -e DATABASE_MIGRATOR_USER -e DATABASE_MIGRATOR_PASSWORD -e SEED_DEMO_PASSWORD \
  -e DEMO_PASSWORD_OLD api node apps/api/dist/database/rotate-demo-password.js </dev/null
# 2. Then .env, so a later seed or verification uses the new one. awk reads the value from the environment,
#    so no character in the password is interpreted by the shell or by sed.
umask 077
awk 'BEGIN { v = ENVIRON["SEED_DEMO_PASSWORD"]; done = 0 }
     /^SEED_DEMO_PASSWORD=/ { print "SEED_DEMO_PASSWORD=\x27" v "\x27"; done = 1; next } { print }
     END { if (!done) print "SEED_DEMO_PASSWORD=\x27" v "\x27" }' .env > .env.new && mv .env.new .env
unset OLD NEW AGAIN SEED_DEMO_PASSWORD DEMO_PASSWORD_OLD
echo "Demo password changed in the database and in .env."
