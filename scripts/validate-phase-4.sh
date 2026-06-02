#!/usr/bin/env bash
set -e

GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${BLUE}====================================================${NC}"
echo -e "${GREEN}🎯  Vault Validation - Phase 4: Offline PWA & Hardening${NC}"
echo -e "${BLUE}====================================================${NC}"

echo -e "\n${YELLOW}🤖 1. Verifying TypeScript Type Compilation...${NC}"
npm run typecheck

echo -e "\n${YELLOW}✨ 2. Checking Style & Formatting Lints...${NC}"
npm run lint

echo -e "\n${YELLOW}🏗️ 3. Building Server and Frontend...${NC}"
npm run build

echo -e "\n${YELLOW}🎭 4. Running Offline Playwright Journey Specs...${NC}"
npx playwright test apps/web/e2e/offline-scanner.spec.ts --config=apps/web/playwright.config.ts

echo -e "\n${BLUE}====================================================${NC}"
echo -e "${GREEN}✅ SUCCESS: Phase 4 Validation Gates successfully passed!${NC}"
echo -e "${BLUE}====================================================${NC}"
