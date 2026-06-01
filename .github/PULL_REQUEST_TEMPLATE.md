## 📝 Description
Provide a brief summary of the changes introduced by this Pull Request.

## 🏛️ Architectural "WHY" Block
> [!IMPORTANT]
> **Why did you design the solution this way?** Referencing **Law 1: Understanding Before Output**, justify your design patterns, database query choices, database indexes, or architectural bounds. (Do not just restate *what* the code does).

## 🎓 Junior-Senior Learning Checkpoint
- [ ] Can you explain the complete flow of data through the modules you created?
- [ ] If a queue fails during this operation, what happens to the transaction? (Check for idempotency).
- [ ] Why did you choose this specific cache TTL (if caching is used)?

## 🔒 Security Audit Checklist
- [ ] **Authentication & Roles**: Are all endpoints protected with appropriate guards (`JwtAuthGuard`, `RolesGuard`)?
- [ ] **Input Validation**: Are payloads validated via NestJS `ValidationPipe` with strict DTO boundaries (`whitelist: true`)?
- [ ] **Database Integrity**: Are database writes inside atomic Prisma transactions (`prisma.$transaction`) where necessary?
- [ ] **Double-Sell Protection**: Is the unique database constraint (`@@unique`) properly handled?

## 🧪 Testing & Verification
### Automated Tests
Specify the exact tests added/run (e.g., `npm run test` or specific integration suites):
```bash
# Command run to verify:
```

### Manual Verification
Describe manual testing steps and paste evidence (screenshots, API response envelopes, CLI logs, or visual carousels):
- Step 1: ...
- Step 2: ...

## 🏷️ Type of Change
- [ ] Feature (non-breaking change which adds functionality)
- [ ] Bug fix (non-breaking change which fixes an issue)
- [ ] Architectural Decision (changes affecting core structures/ADRs)
- [ ] Refactoring / Tech Debt / Documentation
