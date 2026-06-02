#!/usr/bin/env bash
set -e

GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${BLUE}====================================================${NC}"
echo -e "${GREEN}🎯  Vault Validation - Phase 3: Real-Time Sockets & UI${NC}"
echo -e "${BLUE}====================================================${NC}"

echo -e "\n${YELLOW}🤖 1. Verifying TypeScript Type Compilation...${NC}"
npm run typecheck --workspace=@vault/web

echo -e "\n${YELLOW}✨ 2. Checking Style & Formatting Lints...${NC}"
npm run lint --workspace=@vault/web

echo -e "\n${YELLOW}🏗️ 3. Building Next.js Web Artifact Bundle...${NC}"
npm run build --workspace=@vault/web

echo -e "\n${BLUE}====================================================${NC}"
echo -e "${GREEN}✅ SUCCESS: Phase 3 Frontend Gates successfully passed!${NC}"
echo -e "${BLUE}====================================================${NC}"
