#!/usr/bin/env bash
# Queue depth via /health and Bull Board URL
set -e
API_URL="${API_URL:-https://localhost:3000}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"
bash scripts/inspect/inspect-health.sh | grep -A20 '"queues"' || true
echo ""
echo "Bull Board UI: ${API_URL}/dev/queues"
