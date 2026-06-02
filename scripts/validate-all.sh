#!/usr/bin/env bash

# ─────────────────────────────────────────────────────────────────────────────
# validate-all.sh — Vault Global Validation Runner
# ─────────────────────────────────────────────────────────────────────────────
# Runs all validation phases in sequence and writes a master summary.
#
# Usage:
#   ./scripts/validate-all.sh                  # All phases
#   SKIP_LOAD=true ./scripts/validate-all.sh   # Skip phase 5 (load tests)
# ─────────────────────────────────────────────────────────────────────────────

set -e

GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

TIMESTAMP=$(date '+%Y-%m-%d_%H-%M-%S')
RESULTS_DIR="docs/test-results"
MASTER_LOG="${RESULTS_DIR}/all-phases-${TIMESTAMP}.log"
mkdir -p "$RESULTS_DIR"

log() { echo -e "$1" | tee -a "$MASTER_LOG"; }

log "${BLUE}════════════════════════════════════════════════════════════════${NC}"
log "${GREEN}  Vault — Global Validation Runner (All Phases)${NC}"
log "${BLUE}════════════════════════════════════════════════════════════════${NC}"
log "  Timestamp : ${TIMESTAMP}"
log "  Log       : ${MASTER_LOG}"
log ""

# Track statuses without associative arrays (for compatibility with bash 3.2 on macOS)
PHASE_STATUS_1=1
PHASE_STATUS_2=1
PHASE_STATUS_3=1
PHASE_STATUS_4=1
PHASE_STATUS_5="SKIPPED"

run_phase() {
  local NUM="$1"
  local SCRIPT="$2"
  local LABEL="$3"

  log "${YELLOW}━━━ Phase ${NUM}: ${LABEL} ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
  bash "$SCRIPT" 2>&1 | tee -a "$MASTER_LOG"
  local STATUS=$?

  eval "PHASE_STATUS_${NUM}=\$STATUS"

  if [ $STATUS -eq 0 ]; then
    log "${GREEN}  Phase ${NUM} — ${LABEL}: PASSED${NC}\n"
  else
    log "${RED}  Phase ${NUM} — ${LABEL}: FAILED${NC}\n"
  fi
}

run_phase "1" "scripts/validate-phase-1.sh" "Core Data Foundation"
run_phase "2" "scripts/validate-phase-2.sh" "High-Concurrency & Webhooks"
run_phase "3" "scripts/validate-phase-3.sh" "UI, Auth, Events & E2E"
run_phase "4" "scripts/validate-phase-4.sh" "Offline PWA & Hardening"

if [ "${SKIP_LOAD:-false}" != "true" ]; then
  run_phase "5" "scripts/validate-phase-5.sh" "Fest-Scale Load & Stress"
else
  log "${YELLOW}  Phase 5 (Load Tests): SKIPPED (SKIP_LOAD=true)${NC}\n"
  PHASE_STATUS_5="SKIPPED"
fi

# ── Master Summary ────────────────────────────────────────────────────────────
log "${BLUE}════════════════════════════════════════════════════════════════${NC}"
log "${GREEN}  VAULT VALIDATION COMPLETE — ${TIMESTAMP}${NC}"
log "${BLUE}════════════════════════════════════════════════════════════════${NC}"
log ""
log "  Phase Results:"

for NUM in 1 2 3 4 5; do
  eval "STATUS=\$PHASE_STATUS_${NUM}"
  if [ "$STATUS" = "0" ]; then
    log "    ${GREEN}PASS${NC}    Phase ${NUM}"
  elif [ "$STATUS" = "SKIPPED" ]; then
    log "    ${YELLOW}SKIP${NC}    Phase ${NUM}"
  else
    log "    ${RED}FAIL${NC}    Phase ${NUM}"
  fi
done
log ""
log "  Master log → ${MASTER_LOG}"

# ── Write master summary markdown ─────────────────────────────────────────────
MASTER_MD="${RESULTS_DIR}/all-phases-summary-${TIMESTAMP}.md"
cat > "$MASTER_MD" << SUMMARY
# Vault Full Validation Run — ${TIMESTAMP}

| Phase | Description | Status |
|---|---|---|
| Phase 1 | Core Data Foundation | $([ "$PHASE_STATUS_1" = "0" ] && echo "PASS" || echo "FAIL") |
| Phase 2 | High-Concurrency & Webhooks | $([ "$PHASE_STATUS_2" = "0" ] && echo "PASS" || echo "FAIL") |
| Phase 3 | UI, Auth, Events & E2E | $([ "$PHASE_STATUS_3" = "0" ] && echo "PASS" || echo "FAIL") |
| Phase 4 | Offline PWA & Hardening | $([ "$PHASE_STATUS_4" = "0" ] && echo "PASS" || echo "FAIL") |
| Phase 5 | Fest-Scale Load & Stress | $([ "$PHASE_STATUS_5" = "SKIPPED" ] && echo "SKIPPED" || ([ "$PHASE_STATUS_5" = "0" ] && echo "PASS" || echo "FAIL")) |

Full log: \`${MASTER_LOG}\`
SUMMARY

log "  Summary → ${MASTER_MD}"
log "${BLUE}════════════════════════════════════════════════════════════════${NC}"

# Return non-zero if any phase failed
for NUM in 1 2 3 4 5; do
  eval "STATUS=\$PHASE_STATUS_${NUM}"
  if [ "$STATUS" != "0" ] && [ "$STATUS" != "SKIPPED" ]; then
    exit 1
  fi
done
exit 0
