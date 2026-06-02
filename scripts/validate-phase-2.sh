#!/usr/bin/env bash

# Exit immediately if any command fails
set -e

# Define color codes for pretty output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${BLUE}====================================================${NC}"
echo -e "${GREEN}🛡️  Vault Validation - Phase 2: High-Concurrency & Webhooks${NC}"
echo -e "${BLUE}====================================================${NC}"

# 1. Spin up postgres and redis containers
echo -e "\n${YELLOW}🐳 1. Orchestrating Docker containers (PostgreSQL & Redis)...${NC}"
docker-compose up -d postgres redis

# 2. Reset and push schema onto testing database
echo -e "\n${YELLOW}🔄 2. Deploying Prisma schema models to test database (vault_test)...${NC}"
DATABASE_URL="postgresql://vault_user:vault_secure_pass@localhost:5432/vault_test?schema=public" \
  npx prisma db push --schema=apps/api/prisma/schema.prisma --accept-data-loss

# 3. Seed isolated records into test database
echo -e "\n${YELLOW}🌱 3. Seeding baseline data records to test database...${NC}"
DATABASE_URL="postgresql://vault_user:vault_secure_pass@localhost:5432/vault_test?schema=public" \
  npx prisma db seed --schema=apps/api/prisma/schema.prisma

# 4. Check syntax and styling compilation gates
echo -e "\n${YELLOW}✨ 4. Checking TypeScript compiling and linter checks...${NC}"
npm run typecheck
npm run lint

# 5. Run standard Jest Unit tests
echo -e "\n${YELLOW}🧪 5. Executing NestJS Unit test suites...${NC}"
npm run test --workspace=@vault/api

# 6. Run sequential Integration and E2E specs for Phase 2
echo -e "\n${YELLOW}🎯 6. Executing high-concurrency and webhook validation E2E specs...${NC}"
DATABASE_URL="postgresql://vault_user:vault_secure_pass@localhost:5432/vault_test?schema=public" \
  npm run test:e2e --workspace=@vault/api -- --runInBand --forceExit

echo -e "\n${BLUE}====================================================${NC}"
echo -e "${GREEN}✅ SUCCESS: Phase 2 High-Concurrency & Webhook validations passed!${NC}"
echo -e "${BLUE}====================================================${NC}"
