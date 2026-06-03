# Q01 — Auth and groups

## Concept

Infinito team registration: users authenticate, leaders create teams, members join via invite token. Vault uses `AuthModule` + `GroupsModule` with JWT cookies and RBAC guards.

## Try it

1. Register at `/auth/register` (new email) or login as `buyer@vault.com` / `securepassword123`
2. Open `/events/infinito-2k26` → create group at `/groups/create`
3. Copy invite token; second browser → `/groups/join`
4. `GET /groups/:id` shows both members (use Hoppscotch or browser network tab)

## Break it

- Register with invalid email → validation error from `ValidationPipe`
- Join with wrong token → 404/400

## Inspect it

```sql
SELECT id, email, role FROM "User" WHERE email LIKE '%vault%';
SELECT id, name, "inviteToken", "memberCount" FROM "Group";
```

Files: `apps/api/src/auth/`, `apps/api/src/groups/`

## Prove it

```bash
npm run academy:quest-01
```

## Infinito

`TeamsModule` — same invite-code join pattern.
