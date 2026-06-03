# Code tour — Offline QR verification

1. **`apps/api/src/queues/processors/ticket.processor.ts`** — builds signed credential, stores `CredentialToken`
2. **Env `RSA_PRIVATE_KEY` / `RSA_PUBLIC_KEY`** — not `JWT_SECRET`
3. **`apps/web/src/app/scanner/page.tsx`** — camera decode, local signature verify with public key
4. **Dexie / outbox** — offline scan buffer sync

**Experiment:** Q05 — scan offline, then reconnect.
