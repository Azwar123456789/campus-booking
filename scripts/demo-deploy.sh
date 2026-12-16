#!/usr/bin/env bash
# Starts the isolated demo environment from the developer's Mac (docs/MOBILE_DEPLOYMENT.md, steps 4–6).
# Safe to run again after an error: existing secrets and the database volume are kept, roles and migrations
# are idempotent, and the seed is skipped once the demo database has users.
# Uses the Mac's own SSH key and GitHub login; nothing is read from or stored about them. Stops at the first
# error. Production's Caddy is NOT touched here: that is a separate, approved step (06-demo.sh caddy).
#   bash scripts/demo-deploy.sh
# Output (without the GHCR token) is also written to .verify/demo-deploy-<time>.log, which Git ignores.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
S=${DEMO_SERVER:-deploy@65.108.144.218}
TAG=${DEMO_TAG:?set DEMO_TAG, e.g. DEMO_TAG=demo-2026-12-16 bash scripts/demo-deploy.sh}
SCRIPT=infra/server/06-demo.sh
mkdir -p .verify
LOG=.verify/demo-deploy-$(date +%Y%m%dT%H%M%S).log
run() { echo "\$ $*" | tee -a "$LOG"; "$@" 2>&1 | tee -a "$LOG"; }
remote() { echo "\$ 06-demo.sh $*" | tee -a "$LOG"; ssh "$S" "bash -s -- $*" <"$SCRIPT" 2>&1 | tee -a "$LOG"; }

run git push origin feat/fullstack-ai
# Exit code 255 = SSH itself failed (e.g. connection reset): stop instead of treating it as a missing file.
env_rc=0
ssh -n "$S" 'test -e campus-demo/demo.env' || env_rc=$?
if [ "$env_rc" = 255 ]; then
  echo "STOP: no SSH connection to $S. Nothing changed; run again in a moment." | tee -a "$LOG"
  exit 1
fi
if [ "$env_rc" = 0 ]; then
  echo "init: ~/campus-demo/demo.env already exists, keeping it (data, accounts, passwords)" | tee -a "$LOG"
  remote set-tag "$TAG"
else
  remote init "$TAG"
fi
# The demo's compose file can change between runs; copy the current one (only ~/campus-demo is touched).
run scp infra/docker-compose.demo.yml "$S:campus-demo/docker-compose.demo.yml"
remote preflight

echo
echo "GHCR login on the server: paste your GitHub token (read:packages) when asked. It is not logged here."
ssh -t "$S" 'docker login ghcr.io -u Azwar123456789'
trap 'ssh -n "$S" "docker logout ghcr.io" >/dev/null 2>&1 && echo "GHCR: logged out on the server"' EXIT
remote up
# Read-only: production and demo over HTTPS, certificates, resources. Caddy is not restarted here.
remote verify
echo "Done. Log: $LOG"
