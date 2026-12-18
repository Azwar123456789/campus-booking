#!/usr/bin/env bash
# Switches the demo sites on in production's Caddy (docs/MOBILE_DEPLOYMENT.md, step 7) and checks everything
# from the outside, like an examiner. Run on the developer's Mac after scripts/demo-deploy.sh:
#   bash scripts/demo-caddy.sh
# On the server, 06-demo.sh caddy validates the combined config, copies production's Caddy settings, recreates
# ONLY the Caddy container and rolls it back by itself if production stops answering. If production then fails
# from the outside as well, this script rolls Caddy back too. Data and volumes are never touched.
# Output is written to .verify/demo-caddy-<time>.log (ignored by Git).
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
S=${DEMO_SERVER:-deploy@65.108.144.218}
SCRIPT=infra/server/06-demo.sh
PROD_API=https://api.booking.campuskoreskole.dk
PROD_WEB=https://booking.campuskoreskole.dk
DEMO_WEB=https://demo.booking.campuskoreskole.dk
DEMO_APP=https://app.demo.booking.campuskoreskole.dk
mkdir -p .verify
LOG=.verify/demo-caddy-$(date +%Y%m%dT%H%M%S).log
remote() { echo "\$ 06-demo.sh $*" | tee -a "$LOG"; ssh "$S" "bash -s -- $*" <"$SCRIPT" 2>&1 | tee -a "$LOG"; }
say() { echo "$*" | tee -a "$LOG"; }

# url, text the answer must contain. curl verifies the certificate itself (no -k), so a pass also means valid HTTPS.
check() {
  local body
  if body=$(curl -fsS --max-time 15 "$1" 2>&1) && [[ $body == *"$2"* ]]; then
    say "ok   $1"
  else
    say "FAIL $1 (${body:0:120})"
    return 1
  fi
}
prod_from_mac() {
  local failed=0
  check "$PROD_API/api/health" '"status":"ok"' || failed=1
  check "$PROD_WEB/api/health" '"status":"ok"' || failed=1
  check "$PROD_WEB/" '<html' || failed=1
  return $failed
}

if ! remote caddy; then
  say "Server step failed (see above). If production failed there, Caddy was already rolled back on the server."
  exit 1
fi

say "== From this Mac =="
if ! prod_from_mac; then
  say "Production fails from the outside: rolling Caddy back to its normal configuration."
  remote caddy-off
  prod_from_mac && say "Rollback done: production answers again." || say "STOP: production still fails; check the server."
  exit 1
fi
failed=0
check "$DEMO_WEB/api/health" '"status":"ok"' || failed=1
check "$DEMO_WEB/" '<html' || failed=1
check "$DEMO_APP/api/health" '"status":"ok"' || failed=1
check "$DEMO_APP/" '<html' || failed=1
check "$DEMO_APP/tid/123" '<html' || failed=1
if [ $failed = 0 ]; then
  say "Demo OK: $DEMO_WEB and $DEMO_APP. Production unchanged and answering."
else
  say "Production is fine, but a demo address failed (see FAIL above). Production is not affected; the demo can be fixed separately."
fi
say "Log: $LOG"
exit $failed
