#!/usr/bin/env bash
# Pushes the stacked Databaser 2 branches and opens one PR per branch, each against the previous
# one (same workflow as the stacked PRs on day 1). Merge them in this order, oldest first.
set -euo pipefail
cd "$(dirname "$0")/.."
BRANCHES=(feat/auth feat/db-exam-plan feat/db-roles feat/lessons feat/seed-volume feat/index-analysis
  feat/ai-summaries feat/nosql feat/deploy feat/demo-sql docs/db-exam-status feat/prod-server)
git push -u origin "${BRANCHES[@]:1}"
for i in $(seq 1 $((${#BRANCHES[@]} - 1))); do
  head=${BRANCHES[$i]}
  base=${BRANCHES[$((i - 1))]}
  if gh pr view "$head" >/dev/null 2>&1; then echo "PR for $head exists"; continue; fi
  gh pr create --base "$base" --head "$head" --fill
done
