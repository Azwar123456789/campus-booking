#!/usr/bin/env bash
# Production verification from the Mac: DNS, HTTPS/TLS, closed database ports, the API end to end
# on all three databases, the migrator's validation on the server and resource usage.
# Output: .verify/prod-*.log. Stops with exit code 1 if anything fails.
set -uo pipefail
cd "$(dirname "$0")/.."
HOST=${DEPLOY_HOST:-65.108.144.218}
IPV6=${DEPLOY_IPV6:-2a01:4f9:c018:8799::1}
DOMAIN=${API_DOMAIN:-api.booking.campuskoreskole.dk}
WEB=${WEB_DOMAIN:-booking.campuskoreskole.dk}
mkdir -p .verify
LOG=.verify/prod-verify.log
FAIL=0
ok() { echo "OK   $1" | tee -a "$LOG"; }
bad() { echo "FAIL $1" | tee -a "$LOG"; FAIL=1; }
: >"$LOG"

# shellcheck disable=SC2016
eval "$(sed -n '/^load_env()/,/^}/p' scripts/verify-db-exam.sh)"
load_env .env

echo "== DNS" | tee -a "$LOG"
[ "$(dig +short A "$DOMAIN" | tail -1)" = "$HOST" ] && ok "A $DOMAIN = $HOST" || bad "A $DOMAIN = $(dig +short A "$DOMAIN" | tr '\n' ' ')"
[ "$(dig +short AAAA "$DOMAIN" | tail -1)" = "$IPV6" ] && ok "AAAA $DOMAIN = $IPV6" || bad "AAAA $DOMAIN = $(dig +short AAAA "$DOMAIN" | tr '\n' ' ')"

echo "== HTTPS" | tee -a "$LOG"
REDIRECT=$(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' "http://$DOMAIN/api/health")
[[ $REDIRECT == 30[18]\ https://* ]] && ok "HTTP redirects to HTTPS ($REDIRECT)" || bad "HTTP redirect: $REDIRECT"
CERT=$(echo | openssl s_client -connect "$DOMAIN:443" -servername "$DOMAIN" 2>/dev/null | openssl x509 -noout -issuer -enddate 2>/dev/null)
[[ $CERT == *"Let's Encrypt"* ]] && ok "certificate: $(echo "$CERT" | tr '\n' ' ')" || bad "certificate: $CERT"
curl -sS -6 -o /dev/null -w '%{http_code}' "https://$DOMAIN/api/health" 2>/dev/null | grep -q 200 && ok "IPv6 HTTPS reachable" || echo "INFO IPv6 not reachable from this network (not a server fault)" | tee -a "$LOG"

echo "== booking portal (ADR-035)" | tee -a "$LOG"
[ "$(dig +short A "$WEB" | tail -1)" = "$HOST" ] && ok "A $WEB = $HOST" || bad "A $WEB = $(dig +short A "$WEB" | tr '\n' ' ')"
[ "$(curl -s -o /dev/null -w '%{http_code}' "https://$WEB/")" = 200 ] && ok "https://$WEB/ answers 200" || bad "https://$WEB/ does not answer 200"
[ "$(curl -s -o /dev/null -w '%{http_code}' "https://$WEB/elev")" = 200 ] && ok "https://$WEB/elev answers 200" || bad "https://$WEB/elev does not answer 200"
curl -s "https://$WEB/api/health" | grep -q '"database":"up"' && ok "portal reaches the API on its own origin (/api/health)" || bad "https://$WEB/api/health"
WEBCERT=$(echo | openssl s_client -connect "$WEB:443" -servername "$WEB" 2>/dev/null | openssl x509 -noout -issuer 2>/dev/null)
[[ $WEBCERT == *"Let's Encrypt"* ]] && ok "portal certificate: $WEBCERT" || bad "portal certificate: $WEBCERT"

echo "== closed ports (only 22, 80, 443 may answer)" | tee -a "$LOG"
for port in 3000 5432 27017 7474 7687; do
  if nc -z -G 3 "$HOST" "$port" 2>/dev/null; then bad "port $port is OPEN"; else ok "port $port closed"; fi
done

echo "== API end to end (all three databases)" | tee -a "$LOG"
node scripts/verify-production.mjs "https://$DOMAIN" "$SEED_DEMO_PASSWORD" 2>&1 | tee .verify/prod-api.log | tee -a "$LOG"
[ "${PIPESTATUS[0]}" -eq 0 ] || FAIL=1

echo "== on the server: migrator validation and resources" | tee -a "$LOG"
# The script is copied to the server by the deploy workflow; the last line must be the marker, so a
# script that stops early can never count as passed.
ssh "deploy@$HOST" 'bash /opt/campus-booking/04-check.sh' 2>&1 | tee .verify/prod-server.log | tee -a "$LOG"
[ "${PIPESTATUS[0]}" -eq 0 ] && [ "$(tail -1 .verify/prod-server.log)" = "SERVER CHECK COMPLETE" ] || { bad "server check did not complete"; }

echo
[ $FAIL -eq 0 ] && echo "PRODUCTION VERIFIED" | tee -a "$LOG" || { echo "PRODUCTION CHECK FAILED (see $LOG)" | tee -a "$LOG"; exit 1; }
