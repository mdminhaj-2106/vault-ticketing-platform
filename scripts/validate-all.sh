#!/usr/bin/env bash

# Exit immediately if any command fails
set -e

# Define color codes for pretty output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}====================================================${NC}"
echo -e "${GREEN}🏁  Vault Global Validation Runner - All Phases${NC}"
echo -e "${BLUE}====================================================${NC}"

# Execute Phase 1
./scripts/validate-phase-1.sh

# Execute Phase 2
./scripts/validate-phase-2.sh

# Execute Phase 3
./scripts/validate-phase-3.sh

# Execute Phase 4
./scripts/validate-phase-4.sh

echo -e "\n${BLUE}====================================================${NC}"
echo -e "${GREEN}🎉 SUCCESS: All phases and system gates successfully passed!${NC}"
echo -e "${BLUE}====================================================${NC}"
