#!/usr/bin/env bash

# ─────────────────────────────────────────────────────────────────────────────
# validate-phase-5.sh — Vault Phase 5: Fest-Scale Load & Stress Testing
# ─────────────────────────────────────────────────────────────────────────────
# Runs all k6 load tests in sequence and records full metric logs:
#   1. Auth stress        (100→200 VUs, register + login)
#   2. Group registration (200 VUs, create + join + checkout)
#   3. Fest burst         (50→1000 VUs, full checkout + webhook flow)
#   4. WebSocket stress   (concurrent socket connections)
#
# All results are saved as:
#   - JSON metric exports  → docs/test-results/load/
#   - Summary markdown     → docs/test-results/load/summary-<timestamp>.md
#
# Prerequisites:
#   brew install k6
#   API server must be running: npm run dev --workspace=@vault/api
# ─────────────────────────────────────────────────────────────────────────────

set -e

GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
CYAN='\033[0;36m'
NC='\033[0m'

# ── Config ────────────────────────────────────────────────────────────────────
API_URL="${API_URL:-http://localhost:3000}"
WS_URL="${WS_URL:-ws://localhost:3000}"
TIMESTAMP=$(date '+%Y-%m-%d_%H-%M-%S')
RESULTS_DIR="docs/test-results/load"
RUN_LOG="${RESULTS_DIR}/phase-5-${TIMESTAMP}.log"

mkdir -p "$RESULTS_DIR"

log() { echo -e "$1" | tee -a "$RUN_LOG"; }

# ── Preflight ─────────────────────────────────────────────────────────────────
if ! command -v k6 &> /dev/null; then
  log "${RED}ERROR: k6 not installed. Run: brew install k6${NC}"
  exit 1
fi

# Check API is reachable
HTTP_STATUS=$(curl -s -o /dev/null -w "%{http_code}" "${API_URL}/tickets/setup" 2>/dev/null || echo "000")
if [ "$HTTP_STATUS" != "200" ]; then
  log "${RED}ERROR: API not reachable at ${API_URL} (HTTP ${HTTP_STATUS})${NC}"
  log "       Start backend: npm run dev --workspace=@vault/api"
  exit 1
fi

log "${BLUE}════════════════════════════════════════════════════════════════${NC}"
log "${GREEN}  Vault Validation — Phase 5: Fest-Scale Load & Stress Tests${NC}"
log "${BLUE}════════════════════════════════════════════════════════════════${NC}"
log "  API Target    : ${API_URL}"
log "  WS Target     : ${WS_URL}"
log "  Timestamp     : ${TIMESTAMP}"
log "  Results dir   : ${RESULTS_DIR}"
log ""

declare -A EXIT_CODES
declare -A DURATIONS

run_k6() {
  local NAME="$1"
  local SCRIPT="$2"
  local EXTRA_ARGS="${3:-}"
  local OUT_JSON="${RESULTS_DIR}/${NAME}-${TIMESTAMP}.json"

  log "${YELLOW}Running: ${NAME}${NC}"
  log "  Script  : ${SCRIPT}"
  log "  Output  : ${OUT_JSON}"
  log ""

  local START_TS=$(date +%s)

  API_URL="$API_URL" WS_URL="$WS_URL" \
    k6 run "$SCRIPT" \
      --out "json=${OUT_JSON}" \
      --summary-export "${RESULTS_DIR}/${NAME}-summary-${TIMESTAMP}.json" \
      $EXTRA_ARGS \
      2>&1 | tee -a "$RUN_LOG"

  EXIT_CODES["$NAME"]=$?
  DURATIONS["$NAME"]=$(( $(date +%s) - START_TS ))

  if [ "${EXIT_CODES[$NAME]}" -eq 0 ]; then
    log "${GREEN}  ${NAME}: PASSED (${DURATIONS[$NAME]}s)${NC}\n"
  else
    log "${RED}  ${NAME}: THRESHOLD BREACH — check report (${DURATIONS[$NAME]}s)${NC}\n"
  fi

  # Cool-down between test runs — flush Redis between load tests
  log "${CYAN}  Cooling down 10s and flushing Redis capacity keys...${NC}"
  sleep 10
  docker exec vault_redis redis-cli FLUSHALL > /dev/null 2>&1 || \
    log "${YELLOW}  Warning: Redis flush failed (non-fatal)${NC}"
  sleep 5
}

# ── Test 1: Auth Stress ───────────────────────────────────────────────────────
log "${BLUE}── Test 1/4: Authentication Stress ─────────────────────────────${NC}"
run_k6 "auth-stress" "tests/load/auth-stress.js"

# ── Test 2: Group Registration ────────────────────────────────────────────────
log "${BLUE}── Test 2/4: Group Registration Concurrency ─────────────────────${NC}"
run_k6 "group-registration" "tests/load/group-registration.js"

# ── Test 3: Fest Burst (Main Load Test) ───────────────────────────────────────
log "${BLUE}── Test 3/4: Fest-Scale Burst (1000 VU Peak) ────────────────────${NC}"
run_k6 "fest-burst" "tests/load/fest-burst.js"

# ── Test 4: WebSocket Stress ──────────────────────────────────────────────────
log "${BLUE}── Test 4/4: WebSocket Concurrent Connections ───────────────────${NC}"
run_k6 "socket-stress" "tests/load/socket-mock-client.js"

# ── Summary Markdown ──────────────────────────────────────────────────────────
SUMMARY_FILE="${RESULTS_DIR}/phase-5-summary-${TIMESTAMP}.md"

OVERALL_PASS=true
for NAME in "${!EXIT_CODES[@]}"; do
  [ "${EXIT_CODES[$NAME]}" -ne 0 ] && OVERALL_PASS=false
done

cat > "$SUMMARY_FILE" << SUMMARY
# Phase 5 Load Test Run — ${TIMESTAMP}

## Environment
- API Target   : \`${API_URL}\`
- WS Target    : \`${WS_URL}\`
- k6 Version   : \`$(k6 version)\`
- Node Version : \`$(node --version)\`
- Platform     : \`$(uname -s) $(uname -m)\`
- Run ID       : \`${TIMESTAMP}\`

## Test Results

| Test Suite | Status | Duration | JSON Results |
|---|---|---|---|
| Auth Stress (100→200 VUs) | $([ "${EXIT_CODES[auth-stress]:-1}" -eq 0 ] && echo "PASS" || echo "**BREACH**") | ${DURATIONS[auth-stress]:-?}s | \`auth-stress-${TIMESTAMP}.json\` |
| Group Registration (200 VUs) | $([ "${EXIT_CODES[group-registration]:-1}" -eq 0 ] && echo "PASS" || echo "**BREACH**") | ${DURATIONS[group-registration]:-?}s | \`group-registration-${TIMESTAMP}.json\` |
| Fest Burst (50→1000 VUs) | $([ "${EXIT_CODES[fest-burst]:-1}" -eq 0 ] && echo "PASS" || echo "**BREACH**") | ${DURATIONS[fest-burst]:-?}s | \`fest-burst-${TIMESTAMP}.json\` |
| WebSocket Stress | $([ "${EXIT_CODES[socket-stress]:-1}" -eq 0 ] && echo "PASS" || echo "**BREACH**") | ${DURATIONS[socket-stress]:-?}s | \`socket-stress-${TIMESTAMP}.json\` |

## Overall: $([ "$OVERALL_PASS" = true ] && echo "ALL THRESHOLDS MET" || echo "THRESHOLD BREACHES DETECTED")

## SLA Thresholds Reference

| Metric | Threshold |
|---|---|
| \`http_req_duration p(95)\` | < 500ms |
| \`http_req_duration p(99)\` | < 1500ms |
| \`http_req_failed rate\` | < 2% |
| \`checkout_duration_ms p(95)\` | < 600ms |
| \`auth_login_duration_ms p(95)\` | < 300ms |
| \`auth_register_duration_ms p(95)\` | < 500ms |
| \`group_create_duration_ms p(95)\` | < 500ms |
| \`oversell_detected\` | **== 0 (critical)** |
| \`auth_failures\` | == 0 |
| \`group_join_failures\` | == 0 |

## Analysing Results

\`\`\`bash
# View k6 JSON metric file
cat ${RESULTS_DIR}/fest-burst-${TIMESTAMP}.json | jq '.metrics'

# Filter for custom metrics only
cat ${RESULTS_DIR}/fest-burst-${TIMESTAMP}.json | jq 'select(.type == "Metric")'

# Check for any threshold breaches
cat ${RESULTS_DIR}/fest-burst-${TIMESTAMP}.json | jq 'select(.type == "Point" and .data.tags.threshold != null)'
\`\`\`

## Full Run Log
\`${RUN_LOG}\`
SUMMARY

log "${BLUE}════════════════════════════════════════════════════════════════${NC}"
log "  Summary written → ${SUMMARY_FILE}"
log ""

if [ "$OVERALL_PASS" = true ]; then
  log "${GREEN}  ALL THRESHOLDS MET — System ready for public staging${NC}"
else
  log "${RED}  THRESHOLD BREACHES DETECTED — Review results before staging${NC}"
fi

log "${BLUE}════════════════════════════════════════════════════════════════${NC}"

# Exit non-zero if any test breached thresholds
[ "$OVERALL_PASS" = true ] && exit 0 || exit 1
