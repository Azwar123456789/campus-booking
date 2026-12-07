#!/usr/bin/env bash
# Resource usage in production (run on the server as deploy): decides whether the server must be upgraded.
set -euo pipefail
echo "== $(date -u +%FT%TZ) $(hostname)"
uptime
free -m
df -h / | tail -1
docker stats --no-stream --format 'table {{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.MemPerc}}'
