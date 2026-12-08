#!/usr/bin/env bash
# Changes the demo users' password in the LOCAL database and in .env (docs/SECURITY.md). Passwords are typed hidden.
set -euo pipefail
cd "$(dirname "$0")/.."
read -rs -p "Current demo password: " OLD; echo
read -rs -p "New demo password (min. 12 characters): " NEW; echo
read -rs -p "New demo password again: " AGAIN; echo
[ "$NEW" = "$AGAIN" ] || { echo "The two new passwords differ. Nothing changed."; exit 1; }
[ ${#NEW} -ge 12 ] || { echo "At least 12 characters. Nothing changed."; exit 1; }
case "$NEW" in *"'"*) echo "Do not use ' in the password (it quotes the value in .env). Nothing changed."; exit 1 ;; esac
export SEED_DEMO_PASSWORD="$NEW" DEMO_PASSWORD_OLD="$OLD"
# The environment wins over .env in the API's config loader, so the script uses the new password.
npm run --silent db:rotate-demo-password -w @campus-booking/api
umask 077
awk 'BEGIN { v = ENVIRON["SEED_DEMO_PASSWORD"]; done = 0 }
     /^SEED_DEMO_PASSWORD=/ { print "SEED_DEMO_PASSWORD=\x27" v "\x27"; done = 1; next } { print }
     END { if (!done) print "SEED_DEMO_PASSWORD=\x27" v "\x27" }' .env > .env.new && mv .env.new .env
unset OLD NEW AGAIN SEED_DEMO_PASSWORD DEMO_PASSWORD_OLD
echo "Demo password changed in the local database and in .env."
