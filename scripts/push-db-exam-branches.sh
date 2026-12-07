#!/usr/bin/env bash
# Pushes every Databaser 2 branch (history is kept) and opens ONE integration PR from the last
# branch into main. The fixes found by verify-db-exam.sh live on the last branch, so only the
# integrated result can pass CI; that PR is what gets reviewed, checked and merged.
set -euo pipefail
cd "$(dirname "$0")/.."
BRANCHES=(feat/auth feat/db-exam-plan feat/db-roles feat/lessons feat/seed-volume feat/index-analysis
  feat/ai-summaries feat/nosql feat/deploy feat/demo-sql docs/db-exam-status feat/prod-server)
HEAD_BRANCH=feat/prod-server
git push -u origin "${BRANCHES[@]}"
if ! gh pr view "$HEAD_BRANCH" >/dev/null 2>&1; then
  gh pr create --base main --head "$HEAD_BRANCH" \
    --title "Databaser 2: least privilege, lessons, seed, index analysis, AI, MongoDB/Neo4j, migrator, deploy" \
    --body-file docs/PR_DATABASER2.md
fi
gh pr view "$HEAD_BRANCH" --web >/dev/null 2>&1 || true
echo "Watching CI (Ctrl+C stops watching, not CI):"
gh pr checks "$HEAD_BRANCH" --watch
